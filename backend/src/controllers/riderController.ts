import { Response } from 'express';
import { DatabaseManager, HttpError } from '../patterns/singleton/DatabaseManager';
import { AuthenticatedRequest } from '../types';

function sendError(res: Response, err: any, fallback: string): void {
  const status = err instanceof HttpError ? err.status : 500;
  res.status(status).json({ error: err?.message || fallback });
}

// Rider dashboard data
export async function getRiderDashboardHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const riderId = req.user?.riderId;
  if (!riderId) {
    res.status(403).json({ error: 'Rider profile is required.' });
    return;
  }

  try {
    const db = DatabaseManager.getInstance();
    const baseSelect = `SELECT o.order_id, o.total_amount, COALESCE(o.delivery_charge, 60) AS delivery_charge,
                               o.order_state, COALESCE(o.delivery_stage, 'UNASSIGNED') AS delivery_stage,
                               o.created_at, c.full_name AS customer_name, c.delivery_address, c.phone AS customer_phone
                        FROM ORDERS o JOIN CUSTOMERS c ON o.customer_id = c.customer_id`;
    const [availableRows, myRows] = await Promise.all([
      db.queryCamel(`${baseSelect} WHERE o.rider_id IS NULL AND o.delivery_stage != 'DELIVERED' ORDER BY o.order_id DESC`),
      db.queryCamel(`${baseSelect} WHERE o.rider_id = ? ORDER BY o.order_id DESC`, [riderId]),
    ]);

    const subRows = await db.fetchByIds(
      `SELECT so.order_id, so.sub_order_id, so.vendor_id, so.status_code,
              COALESCE(so.specialized_surcharge, 0) AS specialized_surcharge, v.pharmacy_name
       FROM SUB_ORDERS so JOIN VENDORS v ON so.vendor_id = v.vendor_id
       WHERE so.order_id IN (__IDS__) ORDER BY so.sub_order_id ASC`,
      [...availableRows, ...myRows].map((o) => Number(o.orderId))
    );
    const itemRows = await db.fetchByIds(
      `SELECT oi.sub_order_id, oi.item_id, oi.quantity_purchased AS quantity, oi.batch_allocated,
              m.brand_name, m.dosage_strength
       FROM ORDER_ITEMS oi JOIN MEDICINES m ON oi.medicine_id = m.medicine_id
       WHERE oi.sub_order_id IN (__IDS__) ORDER BY oi.item_id ASC`,
      subRows.map((s) => Number(s.subOrderId))
    );

    const itemsBySub = new Map<number, any[]>();
    for (const { subOrderId, ...it } of itemRows) {
      const id = Number(subOrderId);
      itemsBySub.set(id, [...(itemsBySub.get(id) ?? []), it]);
    }
    const subsByOrder = new Map<number, any[]>();
    for (const { orderId, ...so } of subRows) {
      const id = Number(orderId);
      subsByOrder.set(id, [...(subsByOrder.get(id) ?? []), { ...so, items: itemsBySub.get(Number(so.subOrderId)) ?? [] }]);
    }

    const hydrate = (rows: any[]) =>
      rows.map((o) => {
        const subOrders = subsByOrder.get(Number(o.orderId)) ?? [];
        return { ...o, allCollected: subOrders.length > 0 && subOrders.every((s) => s.statusCode === 'COLLECTED'), subOrders };
      });

    const availableOrders = hydrate(availableRows);
    const myOrders = hydrate(myRows);
    const sumCharge = (list: any[]) =>
      Number(list.reduce((sum, o) => sum + Number(o.deliveryCharge || 0), 0).toFixed(2));

    res.json({
      availableOrders,
      myOrders,
      stats: {
        availableCount: availableOrders.length,
        activeCount: myOrders.filter((o) => o.deliveryStage !== 'DELIVERED').length,
        completedCount: myOrders.filter((o) => o.deliveryStage === 'DELIVERED').length,
        totalEarnings: sumCharge(myOrders.filter((o) => o.deliveryStage === 'DELIVERED')),
        pendingEarnings: sumCharge(myOrders.filter((o) => o.deliveryStage !== 'DELIVERED')),
      },
    });
  } catch (err: any) {
    sendError(res, err, 'Failed to load rider dashboard.');
  }
}

// Claim order
export async function claimOrderForDelivery(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const riderId = req.user?.riderId;
  const orderId = Number(req.params.orderId);
  if (!riderId) {
    res.status(403).json({ error: 'Rider profile is required.' });
    return;
  }
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Invalid orderId parameter.' });
    return;
  }

  try {
    await DatabaseManager.getInstance().withTransaction(async (conn) => {
      const [rows] = await conn.query<any[]>(
        'SELECT order_id, rider_id FROM ORDERS WHERE order_id = ?',
        [orderId]
      );
      if (!rows.length) throw new HttpError(404, 'Order not found.');
      if (rows[0].rider_id !== null && rows[0].rider_id !== undefined) {
        throw new HttpError(409, 'Order has already been claimed by a rider.');
      }

      await conn.execute(
        "UPDATE ORDERS SET rider_id = ?, delivery_stage = 'COLLECTING' WHERE order_id = ? AND rider_id IS NULL",
        [riderId, orderId]
      );
    });

    res.json({
      message: `Order #${orderId} claimed! Collect items from each pharmacy stop.`,
      orderId,
      deliveryStage: 'COLLECTING',
    });
  } catch (err: any) {
    sendError(res, err, 'Failed to claim order.');
  }
}

// Collect sub-order
export async function collectSubOrder(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const riderId = req.user?.riderId;
  const subOrderId = Number(req.params.subOrderId);
  if (!riderId) {
    res.status(403).json({ error: 'Rider profile is required.' });
    return;
  }
  if (!Number.isInteger(subOrderId) || subOrderId <= 0) {
    res.status(400).json({ error: 'Invalid subOrderId parameter.' });
    return;
  }

  try {
    const result = await DatabaseManager.getInstance().withTransaction(async (conn) => {
      const [rows] = await conn.query<any[]>(
        `SELECT so.sub_order_id, so.order_id, so.status_code, o.rider_id
         FROM SUB_ORDERS so JOIN ORDERS o ON so.order_id = o.order_id
         WHERE so.sub_order_id = ?`,
        [subOrderId]
      );
      if (!rows.length) throw new HttpError(404, 'Sub-order not found.');
      if (Number(rows[0].rider_id) !== riderId) throw new HttpError(403, 'This order is not assigned to you.');
      if (rows[0].status_code !== 'READY_FOR_PICKUP') {
        throw new HttpError(400, `Vendor must mark sub-order READY_FOR_PICKUP first (current: ${rows[0].status_code}).`);
      }

      const orderId = Number(rows[0].order_id);
      await conn.execute("UPDATE SUB_ORDERS SET status_code = 'COLLECTED' WHERE sub_order_id = ?", [subOrderId]);

      const [remaining] = await conn.query<any[]>(
        "SELECT COUNT(*) AS count FROM SUB_ORDERS WHERE order_id = ? AND status_code != 'COLLECTED'",
        [orderId]
      );
      const allCollected = Number(remaining[0]?.count ?? 0) === 0;
      if (allCollected) {
        await conn.execute("UPDATE ORDERS SET delivery_stage = 'OUT_FOR_DELIVERY' WHERE order_id = ?", [orderId]);
      }
      return { orderId, allCollected };
    });

    res.json({
      message: result.allCollected
        ? `Sub-order #${subOrderId} collected! All stops complete — Order #${result.orderId} is now OUT FOR DELIVERY.`
        : `Sub-order #${subOrderId} collected from pharmacy.`,
      subOrderId,
      ...result,
      deliveryStage: result.allCollected ? 'OUT_FOR_DELIVERY' : 'COLLECTING',
    });
  } catch (err: any) {
    sendError(res, err, 'Failed to mark sub-order collected.');
  }
}

// Deliver order
export async function deliverWholeOrder(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const riderId = req.user?.riderId;
  const orderId = Number(req.params.orderId);
  if (!riderId) {
    res.status(403).json({ error: 'Rider profile is required.' });
    return;
  }
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Invalid orderId parameter.' });
    return;
  }

  try {
    await DatabaseManager.getInstance().withTransaction(async (conn) => {
      const [orderRows] = await conn.query<any[]>(
        'SELECT order_id, rider_id FROM ORDERS WHERE order_id = ?',
        [orderId]
      );
      if (!orderRows.length) throw new HttpError(404, 'Order not found.');
      if (Number(orderRows[0].rider_id) !== riderId) throw new HttpError(403, 'This order is not assigned to you.');

      const [uncollected] = await conn.query<any[]>(
        "SELECT COUNT(*) AS count FROM SUB_ORDERS WHERE order_id = ? AND status_code != 'COLLECTED'",
        [orderId]
      );
      if (Number(uncollected[0]?.count ?? 0) > 0) {
        throw new HttpError(400, 'Collect all pharmacy sub-orders before marking the order as delivered.');
      }

      await conn.execute("UPDATE ORDERS SET delivery_stage = 'DELIVERED' WHERE order_id = ?", [orderId]);
      await conn.execute("UPDATE SUB_ORDERS SET status_code = 'DELIVERED' WHERE order_id = ?", [orderId]);
    });

    res.json({
      message: `Order #${orderId} delivered! Customer and all pharmacies updated to DELIVERED.`,
      orderId,
      deliveryStage: 'DELIVERED',
    });
  } catch (err: any) {
    sendError(res, err, 'Failed to complete delivery.');
  }
}
