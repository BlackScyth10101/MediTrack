import { Response } from 'express';
import { DatabaseManager, HttpError } from '../patterns/singleton/DatabaseManager';
import { buildMedicine, StandardMedicineBuilder } from '../patterns/builder/MedicineBuilder';
import { CatalogUpdateSubject } from '../patterns/observer/Observer';
import { AuthenticatedRequest } from '../types';

function groupBy<T, K>(rows: T[], keyFn: (row: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const row of rows) {
    const k = keyFn(row);
    map.set(k, [...(map.get(k) ?? []), row]);
  }
  return map;
}

async function fetchPendingVendors(db: DatabaseManager) {
  const rows = await db.queryCamel(
    `SELECT v.vendor_id, v.user_id, v.pharmacy_name, v.trade_license_no, v.phone,
            v.discount_percent, v.is_approved, u.email, u.created_at
     FROM VENDORS v JOIN USERS u ON v.user_id = u.user_id
     WHERE v.is_approved = 0 ORDER BY v.vendor_id DESC`
  );
  return rows.map((r) => ({ ...r, isApproved: Boolean(r.isApproved) }));
}

function fetchMasterCatalog(db: DatabaseManager) {
  return db.queryCamel(
    `SELECT medicine_id, generic_name, brand_name, dosage_strength, therapeutic_category, contraindications,
            unit_price, COALESCE(manufacturer, '') AS manufacturer, COALESCE(pack_info, '') AS pack_info,
            COALESCE(indications, '') AS indications, COALESCE(pharmacology, '') AS pharmacology,
            COALESCE(dosage_admin, '') AS dosage_admin, COALESCE(interaction, '') AS interaction,
            COALESCE(side_effects, '') AS side_effects,
            COALESCE(pregnancy_lactation, '') AS pregnancy_lactation,
            COALESCE(precautions, '') AS precautions, COALESCE(overdose_effects, '') AS overdose_effects,
            COALESCE(storage_conditions, '') AS storage_conditions,
            COALESCE(image_url, '/medicines/tablet-pack.svg') AS image_url, curated_by_admin_id
     FROM MEDICINES ORDER BY medicine_id DESC`
  );
}

// GET /api/admin/vendors/pending Lists all pending pharmacies
export async function getPendingVendors(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    res.json({ vendors: await fetchPendingVendors(DatabaseManager.getInstance()) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch pending vendors.' });
  }
}

// Approve or reject vendor
export async function verifyVendor(req: AuthenticatedRequest, res: Response): Promise<void> {
  const vendorId = Number(req.params.vendorId);
  if (!Number.isInteger(vendorId) || vendorId <= 0) {
    res.status(400).json({ error: 'Invalid vendorId parameter.' });
    return;
  }

  if (!req.user?.adminId) {
    res.status(403).json({ error: 'Admin profile ID missing from token.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    const existing = await dbManager.query<any[]>(
      'SELECT vendor_id, pharmacy_name, is_approved FROM VENDORS WHERE vendor_id = ?',
      [vendorId]
    );

    if (!existing.length) {
      res.status(404).json({ error: 'Vendor not found.' });
      return;
    }

    await dbManager.query(
      'UPDATE VENDORS SET is_approved = 1, verified_by_admin_id = ? WHERE vendor_id = ?',
      [req.user.adminId, vendorId]
    );

    res.json({
      message: `Vendor "${existing[0].pharmacy_name}" approved successfully.`,
      vendorId,
      isApproved: true,
      verifiedByAdminId: req.user.adminId,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to verify vendor.' });
  }
}

// List master medicines
export async function listMedicines(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    res.json({ medicines: await fetchMasterCatalog(DatabaseManager.getInstance()) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch master medicines.' });
  }
}

// Build medicine from body
function buildMedicineFromBody(body: any) {
  return buildMedicine(new StandardMedicineBuilder(), body);
}

// Create master medicine
export async function createMedicine(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user?.adminId) {
    res.status(403).json({ error: 'Admin profile ID missing from token.' });
    return;
  }

  try {
    const data = buildMedicineFromBody(req.body);
    const result = await DatabaseManager.getInstance().insert('MEDICINES', {
      ...data,
      curated_by_admin_id: req.user.adminId,
    });
    const medicineId = Number(result.insertId);

    // Notify subscribers
    await CatalogUpdateSubject.getInstance().notify({
      medicineId,
      brandName: data.brand_name,
      genericName: data.generic_name,
      dosageStrength: data.dosage_strength,
      therapeuticCategory: data.therapeutic_category,
    });

    res.status(201).json({
      message: 'Master medicine created and announced to all subscribed users.',
      medicine: {
        medicineId,
        genericName: data.generic_name,
        brandName: data.brand_name,
        dosageStrength: data.dosage_strength,
        therapeuticCategory: data.therapeutic_category,
        contraindications: data.contraindications,
        unitPrice: data.unit_price,
        curatedByAdminId: req.user.adminId,
      },
    });
  } catch (err: any) {
    res.status(err instanceof HttpError ? err.status : 500).json({
      error: err.message || 'Failed to create medicine.',
    });
  }
}

// Update master medicine
export async function updateMedicine(req: AuthenticatedRequest, res: Response): Promise<void> {
  const medicineId = Number(req.params.medicineId);
  if (!Number.isInteger(medicineId) || medicineId <= 0) {
    res.status(400).json({ error: 'Invalid medicineId parameter.' });
    return;
  }

  try {
    const data = buildMedicineFromBody(req.body);
    const dbManager = DatabaseManager.getInstance();
    const existing = await dbManager.query<any[]>(
      'SELECT medicine_id FROM MEDICINES WHERE medicine_id = ?',
      [medicineId]
    );
    if (!existing.length) {
      res.status(404).json({ error: 'Medicine not found.' });
      return;
    }

    await dbManager.update('MEDICINES', data, { medicine_id: medicineId });

    // Sync vendor prices
    await dbManager.query(
      `UPDATE VENDOR_INVENTORY
       SET unit_price = ROUND(
         ? * (1.0 - COALESCE((SELECT v.discount_percent FROM VENDORS v WHERE v.vendor_id = VENDOR_INVENTORY.vendor_id), 0) / 100.0),
         2
       )
       WHERE medicine_id = ?`,
      [data.unit_price, medicineId]
    );

    res.json({
      message: 'Master medicine updated.',
      medicine: {
        medicineId,
        genericName: data.generic_name,
        brandName: data.brand_name,
        dosageStrength: data.dosage_strength,
        therapeuticCategory: data.therapeutic_category,
        contraindications: data.contraindications,
        unitPrice: data.unit_price,
      },
    });
  } catch (err: any) {
    res.status(err instanceof HttpError ? err.status : 500).json({
      error: err.message || 'Failed to update medicine.',
    });
  }
}

// Delete master medicine
export async function deleteMedicine(req: AuthenticatedRequest, res: Response): Promise<void> {
  const medicineId = Number(req.params.medicineId);
  if (!Number.isInteger(medicineId) || medicineId <= 0) {
    res.status(400).json({ error: 'Invalid medicineId parameter.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    const existing = await dbManager.query<any[]>(
      'SELECT medicine_id FROM MEDICINES WHERE medicine_id = ?',
      [medicineId]
    );

    if (!existing.length) {
      res.status(404).json({ error: 'Medicine not found.' });
      return;
    }

    await dbManager.query('DELETE FROM MEDICINES WHERE medicine_id = ?', [medicineId]);
    res.json({ message: 'Master medicine deleted.', medicineId });
  } catch (err: any) {
    const msg = String(err.message || '');
    if (
      err.code === 'ER_ROW_IS_REFERENCED_2' ||
      msg.includes('FOREIGN KEY constraint failed') ||
      msg.includes('foreign key constraint fails')
    ) {
      res.status(409).json({
        error:
          'Cannot delete this medicine because active vendor inventory batches or order records reference it.',
      });
      return;
    }
    res.status(500).json({ error: msg || 'Failed to delete medicine.' });
  }
}

// List all orders
export async function listAllOrders(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const db = DatabaseManager.getInstance();
    const orders = await db.queryCamel(
      `SELECT o.order_id, o.total_amount, o.order_state, o.payment_status, o.created_at,
              c.full_name AS customer_name, c.delivery_address, u.email AS customer_email
       FROM ORDERS o
       JOIN CUSTOMERS c ON o.customer_id = c.customer_id
       JOIN USERS u ON c.user_id = u.user_id
       ORDER BY o.order_id DESC`
    );

    const itemRows = orders.length
      ? await db.queryCamel(
          `SELECT so.order_id, oi.item_id, so.sub_order_id, so.status_code, v.pharmacy_name,
                  m.brand_name, m.generic_name, m.dosage_strength, oi.batch_allocated,
                  oi.quantity_purchased AS quantity, oi.agreed_unit_price AS unit_price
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
    res.status(500).json({ error: err.message || 'Failed to fetch platform orders.' });
  }
}

// Admin dashboard data
export async function getAdminDashboardHandler(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const db = DatabaseManager.getInstance();
    const [pendingVendors, pendingDiscountRequests, commissionRows, medicines, orderRows] = await Promise.all([
      fetchPendingVendors(db),
      db.queryCamel(
        `SELECT v.vendor_id, v.pharmacy_name, v.trade_license_no, v.discount_percent,
                v.pending_discount_percent, u.email
         FROM VENDORS v JOIN USERS u ON v.user_id = u.user_id
         WHERE v.pending_discount_percent IS NOT NULL ORDER BY v.vendor_id DESC`
      ),
      db.queryCamel(
        `SELECT v.vendor_id, v.pharmacy_name, COALESCE(v.commission_rate, 3.0) AS commission_rate,
                COALESCE(SUM(oi.agreed_unit_price * oi.quantity_purchased), 0) AS total_sales
         FROM VENDORS v
         LEFT JOIN SUB_ORDERS so ON v.vendor_id = so.vendor_id
         LEFT JOIN ORDER_ITEMS oi ON so.sub_order_id = oi.sub_order_id
         WHERE v.is_approved = 1
         GROUP BY v.vendor_id, v.pharmacy_name, v.commission_rate`
      ),
      fetchMasterCatalog(db),
      db.queryCamel(
        `SELECT o.order_id, o.total_amount, COALESCE(o.delivery_charge, 60) AS delivery_charge,
                COALESCE(o.platform_fee, 15) AS platform_fee,
                o.order_state, o.payment_status, o.created_at,
                c.full_name AS customer_name, c.delivery_address
         FROM ORDERS o JOIN CUSTOMERS c ON o.customer_id = c.customer_id
         ORDER BY o.order_id DESC`
      ),
    ]);

    const subRows = await db.fetchByIds(
      `SELECT so.order_id, so.sub_order_id, so.status_code,
              COALESCE(so.specialized_surcharge, 0) AS specialized_surcharge, v.pharmacy_name,
              COALESCE((SELECT SUM(oi.agreed_unit_price * oi.quantity_purchased) FROM ORDER_ITEMS oi WHERE oi.sub_order_id = so.sub_order_id), 0) AS items_total
       FROM SUB_ORDERS so JOIN VENDORS v ON so.vendor_id = v.vendor_id
       WHERE so.order_id IN (__IDS__) ORDER BY so.sub_order_id ASC`,
      orderRows.map((o) => Number(o.orderId))
    );
    const subsByOrder = groupBy(subRows, (s) => Number(s.orderId));
    const orders = orderRows.map((o) => {
      const subOrders = (subsByOrder.get(Number(o.orderId)) ?? []).map(({ orderId: _o, ...s }) => s);
      const itemsTotal = subOrders.reduce((sum, s) => sum + Number(s.itemsTotal || 0), 0);
      return { ...o, itemsTotal: Number(itemsTotal.toFixed(2)), subOrders };
    });

    const vendorCommissions = commissionRows.map((r) => {
      const totalSales = Number(Number(r.totalSales || 0).toFixed(2));
      const commissionRate = Number(r.commissionRate || 3);
      const adminCommission = Number((totalSales * (commissionRate / 100)).toFixed(2));
      return { ...r, totalSales, commissionRate, adminCommission, netVendorEarnings: Number((totalSales - adminCommission).toFixed(2)) };
    });

    const totalRevenue = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
    const totalProductSales = orders.reduce((sum, o) => sum + Number(o.itemsTotal || 0), 0);
    const totalPlatformFees = orders.reduce((sum, o) => sum + Number(o.platformFee ?? 15), 0);
    const totalDeliveryFees = orders.reduce((sum, o) => sum + Number(o.deliveryCharge ?? 60), 0);
    const totalVendorCommission = vendorCommissions.reduce((sum, v) => sum + Number(v.adminCommission || 0), 0);

    res.json({
      pendingVendors,
      pendingDiscountRequests,
      vendorCommissions,
      medicines,
      orders,
      stats: {
        pendingVendorsCount: pendingVendors.length,
        totalMedicinesCount: medicines.length,
        totalOrdersCount: orders.length,
        totalProductSales: Number(totalProductSales.toFixed(2)),
        totalPlatformFees: Number(totalPlatformFees.toFixed(2)),
        totalVendorCommission: Number(totalVendorCommission.toFixed(2)),
        totalAdminIncome: Number((totalPlatformFees + totalVendorCommission).toFixed(2)),
        totalDeliveryFees: Number(totalDeliveryFees.toFixed(2)),
        totalRevenue: Number(totalRevenue.toFixed(2)),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load admin dashboard.' });
  }
}

// Review vendor discount
export async function reviewVendorDiscount(req: AuthenticatedRequest, res: Response): Promise<void> {
  const vendorId = Number(req.params.vendorId);
  if (!Number.isInteger(vendorId) || vendorId <= 0) {
    res.status(400).json({ error: 'Invalid vendorId parameter.' });
    return;
  }

  const approve = Boolean(req.body?.approve);

  try {
    const result = await DatabaseManager.getInstance().withTransaction(async (conn) => {
      const [rows] = await conn.query<any[]>(
        'SELECT vendor_id, pharmacy_name, discount_percent, pending_discount_percent FROM VENDORS WHERE vendor_id = ?',
        [vendorId]
      );
      if (!rows.length) throw new HttpError(404, 'Vendor not found.');

      const pending = rows[0].pending_discount_percent;
      if (pending === null || pending === undefined) {
        throw new HttpError(400, 'No pending discount request for this vendor.');
      }

      const nextDiscount = Number(pending);
      if (approve) {
        await conn.execute(
          'UPDATE VENDORS SET discount_percent = ?, pending_discount_percent = NULL WHERE vendor_id = ?',
          [nextDiscount, vendorId]
        );
        await conn.execute(
          `UPDATE VENDOR_INVENTORY
           SET unit_price = ROUND(
             (SELECT m.unit_price FROM MEDICINES m WHERE m.medicine_id = VENDOR_INVENTORY.medicine_id)
             * (1.0 - ? / 100.0),
             2
           )
           WHERE vendor_id = ?`,
          [nextDiscount, vendorId]
        );
      } else {
        await conn.execute('UPDATE VENDORS SET pending_discount_percent = NULL WHERE vendor_id = ?', [
          vendorId,
        ]);
      }

      return { pharmacyName: rows[0].pharmacy_name, discountPercent: approve ? nextDiscount : Number(rows[0].discount_percent) };
    });

    res.json({
      message: approve
        ? `Approved ${result.discountPercent}% discount for ${result.pharmacyName}. Store prices adjusted automatically.`
        : `Rejected discount change request for ${result.pharmacyName}.`,
      vendorId,
      ...result,
    });
  } catch (err: any) {
    res.status(err instanceof HttpError ? err.status : 500).json({
      error: err.message || 'Failed to review discount request.',
    });
  }
}
