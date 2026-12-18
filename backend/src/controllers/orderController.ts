import { Response } from 'express';
import { DatabaseManager, HttpError } from '../patterns/singleton/DatabaseManager';
import { DeliveryFeeCalculator } from '../patterns/decorator/SurchargeCalculator';
import { AuthenticatedRequest } from '../types';

// Cart item shape
interface CheckoutItemInput {
  inventoryId: number;
  quantity: number;
}

// Checkout order
export async function checkoutOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
  const customerId = req.user?.customerId;
  if (!customerId) {
    res.status(403).json({ error: 'Customer profile is required to place an order.' });
    return;
  }

  const rawItems: CheckoutItemInput[] = Array.isArray(req.body?.items) ? req.body.items : [];
  const deliveryTier = String(req.body?.deliveryTier ?? 'normal').toLowerCase();
  const customAddress = String(req.body?.deliveryAddress ?? '').trim();
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Cart is empty. Add at least one item to checkout.' });
    return;
  }

  // Merge duplicate inventoryId rows so stock checks remain exact
  const mergedMap = new Map<number, number>();
  for (const item of rawItems) {
    const inventoryId = Number(item.inventoryId);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(inventoryId) || inventoryId <= 0) {
      res.status(400).json({ error: 'Invalid inventoryId in cart items.' });
      return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      res.status(400).json({ error: 'Quantity must be a positive integer.' });
      return;
    }
    mergedMap.set(inventoryId, (mergedMap.get(inventoryId) || 0) + quantity);
  }

  try {
    const order = await DatabaseManager.getInstance().withTransaction(async (conn) => {
      interface VerifiedLine {
        inventoryId: number;
        vendorId: number;
        pharmacyName: string;
        medicineId: number;
        brandName: string;
        therapeuticCategory: string;
        batchNo: string;
        expiryDate: string;
        unitPrice: number;
        quantity: number;
        remainingStock: number;
      }

      const verifiedLines: VerifiedLine[] = [];
      let itemsSubtotal = 0;

      for (const [inventoryId, quantity] of mergedMap.entries()) {
        const [rows] = await conn.query<any[]>(
          `SELECT vi.inventory_id, vi.vendor_id, vi.medicine_id, vi.batch_no, vi.expiry_date,
                  vi.stock_quantity, vi.is_active,
                  v.pharmacy_name, v.is_approved, v.discount_percent,
                  m.brand_name, m.therapeutic_category, m.unit_price AS base_price
           FROM VENDOR_INVENTORY vi
           JOIN VENDORS v ON vi.vendor_id = v.vendor_id
           JOIN MEDICINES m ON vi.medicine_id = m.medicine_id
           WHERE vi.inventory_id = ?`,
          [inventoryId]
        );

        if (!rows.length) throw new HttpError(404, `Inventory item #${inventoryId} was not found.`);

        const row = rows[0];
        if (!Boolean(row.is_active) || !Boolean(row.is_approved)) {
          throw new HttpError(400, `${row.brand_name} from ${row.pharmacy_name} is no longer available.`);
        }

        const expiry = new Date(row.expiry_date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (expiry <= today) {
          throw new HttpError(400, `Batch ${row.batch_no} of ${row.brand_name} is expired and cannot be ordered.`);
        }

        const available = Number(row.stock_quantity);
        if (available < quantity) {
          throw new HttpError(
            409,
            `Insufficient stock for ${row.brand_name} (${row.pharmacy_name}): requested ${quantity}, available ${available}.`
          );
        }

        const unitPrice = Number(
          (Number(row.base_price) * (1 - Number(row.discount_percent || 0) / 100)).toFixed(2)
        );
        itemsSubtotal += unitPrice * quantity;

        verifiedLines.push({
          inventoryId,
          vendorId: Number(row.vendor_id),
          pharmacyName: row.pharmacy_name,
          medicineId: Number(row.medicine_id),
          brandName: row.brand_name,
          therapeuticCategory: row.therapeutic_category || '',
          batchNo: row.batch_no,
          expiryDate:
            row.expiry_date instanceof Date
              ? row.expiry_date.toISOString().slice(0, 10)
              : String(row.expiry_date).slice(0, 10),
          unitPrice,
          quantity,
          remainingStock: available - quantity,
        });
      }

      const linesByVendor = new Map<number, VerifiedLine[]>();
      for (const line of verifiedLines) {
        linesByVendor.set(line.vendorId, [...(linesByVendor.get(line.vendorId) || []), line]);
      }

      const deliveryResult = DeliveryFeeCalculator.calculate(deliveryTier);
      const DELIVERY_CHARGE = deliveryResult.deliveryCharge;
      const PLATFORM_FEE = 15.0;
      const grandTotal = Number((itemsSubtotal + DELIVERY_CHARGE + PLATFORM_FEE).toFixed(2));

      if (customAddress.length >= 5) {
        await conn.execute('UPDATE CUSTOMERS SET delivery_address = ? WHERE customer_id = ?', [
          customAddress,
          customerId,
        ]);
      }

      const [orderInsert] = await conn.execute<{ insertId: number }>(
        `INSERT INTO ORDERS (customer_id, total_amount, delivery_charge, platform_fee, order_state, delivery_stage, payment_status)
         VALUES (?, ?, ?, ?, 'CONFIRMED', 'UNASSIGNED', 'PAID')`,
        [customerId, grandTotal, DELIVERY_CHARGE, PLATFORM_FEE]
      );
      const orderId = Number(orderInsert.insertId);
      const subOrdersSummary: any[] = [];

      for (const [vendorId, lines] of linesByVendor.entries()) {
        const [subInsert] = await conn.execute<{ insertId: number }>(
          `INSERT INTO SUB_ORDERS (order_id, vendor_id, status_code, specialized_surcharge)
           VALUES (?, ?, 'PENDING', 0.00)`,
          [orderId, vendorId]
        );
        const subOrderId = Number(subInsert.insertId);

        for (const line of lines) {
          await conn.execute(
            `INSERT INTO ORDER_ITEMS (sub_order_id, inventory_id, medicine_id, quantity_purchased, agreed_unit_price, batch_allocated)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [subOrderId, line.inventoryId, line.medicineId, line.quantity, line.unitPrice, line.batchNo]
          );
          await conn.execute(
            'UPDATE VENDOR_INVENTORY SET stock_quantity = stock_quantity - ? WHERE inventory_id = ?',
            [line.quantity, line.inventoryId]
          );
        }

        subOrdersSummary.push({
          subOrderId,
          vendorId,
          pharmacyName: lines[0].pharmacyName,
          statusCode: 'PENDING',
          items: lines,
        });
      }

      return {
        orderId,
        customerId,
        totalAmount: grandTotal,
        deliveryCharge: DELIVERY_CHARGE,
        platformFee: PLATFORM_FEE,
        deliveryDescription: deliveryResult.description,
        orderState: 'CONFIRMED',
        deliveryStage: 'UNASSIGNED',
        paymentStatus: 'PAID',
        subOrders: subOrdersSummary,
      };
    });

    res.status(201).json({ message: 'Order placed successfully.', order });
  } catch (err: any) {
    res.status(err instanceof HttpError ? err.status : 500).json({ error: err.message || 'Checkout failed.' });
  }
}

// Get customer orders
export async function getMyOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
  const customerId = req.user?.customerId;
  if (!customerId) {
    res.status(403).json({ error: 'Customer profile is required.' });
    return;
  }

  try {
    const db = DatabaseManager.getInstance();
    const orders = await db.queryCamel(
      `SELECT order_id, total_amount, COALESCE(delivery_charge, 60) AS delivery_charge,
              COALESCE(platform_fee, 15) AS platform_fee,
              order_state, COALESCE(delivery_stage, 'UNASSIGNED') AS delivery_stage,
              payment_status, created_at
       FROM ORDERS WHERE customer_id = ? ORDER BY order_id DESC`,
      [customerId]
    );

    const itemRows = orders.length
      ? await db.queryCamel(
          `SELECT so.order_id, oi.item_id, oi.medicine_id, so.vendor_id, so.sub_order_id, so.status_code,
                  COALESCE(so.specialized_surcharge, 0) AS specialized_surcharge,
                  m.brand_name, m.generic_name, m.dosage_strength, v.pharmacy_name,
                  oi.batch_allocated, oi.quantity_purchased AS quantity, oi.agreed_unit_price AS unit_price
           FROM SUB_ORDERS so
           JOIN ORDER_ITEMS oi ON so.sub_order_id = oi.sub_order_id
           JOIN MEDICINES m ON oi.medicine_id = m.medicine_id
           JOIN VENDORS v ON so.vendor_id = v.vendor_id
           WHERE so.order_id IN (${orders.map(() => '?').join(',')})
           ORDER BY so.sub_order_id ASC, oi.item_id ASC`,
          orders.map((o) => Number(o.orderId))
        )
      : [];

    const itemsByOrder = new Map<number, any[]>();
    for (const { orderId, ...it } of itemRows) {
      const id = Number(orderId);
      itemsByOrder.set(id, [...(itemsByOrder.get(id) ?? []), it]);
    }

    res.json({
      orders: orders.map((o) => ({ ...o, items: itemsByOrder.get(Number(o.orderId)) ?? [] })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load orders.' });
  }
}
