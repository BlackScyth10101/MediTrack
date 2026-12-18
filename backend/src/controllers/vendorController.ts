import { Response } from 'express';
import { DatabaseManager } from '../patterns/singleton/DatabaseManager';
import { AuthenticatedRequest } from '../types';

function fetchMasterSummary(db: DatabaseManager) {
  return db.queryCamel(
    `SELECT medicine_id, generic_name, brand_name, dosage_strength, therapeutic_category, unit_price
     FROM MEDICINES ORDER BY generic_name ASC`
  );
}

async function fetchVendorInventory(db: DatabaseManager, vendorId: number) {
  const rows = await db.queryCamel(
    `SELECT vi.inventory_id, vi.vendor_id, vi.medicine_id, vi.batch_no, vi.expiry_date,
            vi.stock_quantity, vi.is_active,
            m.unit_price AS base_price, v.discount_percent,
            ROUND(m.unit_price * (1.0 - COALESCE(v.discount_percent, 0) / 100.0), 2) AS unit_price,
            m.generic_name, m.brand_name, m.dosage_strength, m.therapeutic_category
     FROM VENDOR_INVENTORY vi
     JOIN MEDICINES m ON vi.medicine_id = m.medicine_id
     JOIN VENDORS v ON vi.vendor_id = v.vendor_id
     WHERE vi.vendor_id = ? ORDER BY vi.inventory_id DESC`,
    [vendorId]
  );
  return rows.map((row) => ({
    ...row,
    expiryDate: String(row.expiryDate).slice(0, 10),
    isActive: Boolean(row.isActive),
  }));
}

async function fetchVendorSubOrders(db: DatabaseManager, vendorId: number) {
  const subOrders = await db.queryCamel(
    `SELECT so.sub_order_id, so.order_id, so.status_code,
            COALESCE(so.specialized_surcharge, 0) AS specialized_surcharge,
            o.order_state, o.payment_status, o.created_at,
            c.full_name AS customer_name, c.delivery_address, c.phone AS customer_phone
     FROM SUB_ORDERS so
     JOIN ORDERS o ON so.order_id = o.order_id
     JOIN CUSTOMERS c ON o.customer_id = c.customer_id
     WHERE so.vendor_id = ? ORDER BY so.sub_order_id DESC`,
    [vendorId]
  );
  const itemRows = await db.fetchByIds(
    `SELECT oi.sub_order_id, oi.item_id, oi.quantity_purchased AS quantity,
            oi.agreed_unit_price AS unit_price, oi.batch_allocated,
            m.brand_name, m.generic_name, m.dosage_strength
     FROM ORDER_ITEMS oi JOIN MEDICINES m ON oi.medicine_id = m.medicine_id
     WHERE oi.sub_order_id IN (__IDS__) ORDER BY oi.item_id ASC`,
    subOrders.map((so) => Number(so.subOrderId))
  );
  const itemsBySub = new Map<number, any[]>();
  for (const { subOrderId, ...it } of itemRows) {
    const id = Number(subOrderId);
    itemsBySub.set(id, [...(itemsBySub.get(id) ?? []), it]);
  }
  return subOrders.map((so) => {
    const items = itemsBySub.get(Number(so.subOrderId)) ?? [];
    const itemsSubtotal = items.reduce((sum, it) => sum + Number(it.unitPrice) * Number(it.quantity), 0);
    const surcharge = Number(so.specializedSurcharge || 0);
    return {
      ...so,
      specializedSurcharge: Number(surcharge.toFixed(2)),
      subTotal: Number((itemsSubtotal + surcharge).toFixed(2)),
      items,
    };
  });
}

// Check future date
function isFutureDate(dateStr: string): boolean {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed > today;
}

// List master medicines
export async function listMasterMedicinesForVendor(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    res.json({ medicines: await fetchMasterSummary(DatabaseManager.getInstance()) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch master medicines.' });
  }
}

// List vendor batches
export async function getVendorInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    res.json({ inventory: await fetchVendorInventory(DatabaseManager.getInstance(), req.user!.vendorId!) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch vendor inventory.' });
  }
}

// Add vendor batch
export async function addVendorInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const vendorId = req.user!.vendorId!;
  const { medicineId, batchNo, expiryDate, stockQuantity } = req.body;

  const medId = Number(medicineId);
  const qty = Number(stockQuantity);

  if (!Number.isInteger(medId) || medId <= 0) {
    res.status(400).json({ error: 'Valid medicineId is required.' });
    return;
  }
  if (!batchNo || !String(batchNo).trim()) {
    res.status(400).json({ error: 'batchNo is required.' });
    return;
  }
  if (!expiryDate || !isFutureDate(String(expiryDate))) {
    res.status(400).json({ error: 'expiryDate must be a valid future date (YYYY-MM-DD).' });
    return;
  }
  if (!Number.isInteger(qty) || qty <= 0) {
    res.status(400).json({ error: 'stockQuantity must be an integer greater than 0.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    const [med, vendorRows] = await Promise.all([
      dbManager.query<any[]>('SELECT medicine_id, brand_name, unit_price FROM MEDICINES WHERE medicine_id = ?', [medId]),
      dbManager.query<any[]>('SELECT discount_percent FROM VENDORS WHERE vendor_id = ?', [vendorId]),
    ]);
    if (!med.length) {
      res.status(404).json({ error: 'Referenced master medicine does not exist.' });
      return;
    }

    const basePrice = Number(med[0].unit_price || 0);
    const discountPercent = Number(vendorRows[0]?.discount_percent || 0);
    const effectivePrice = Number((basePrice * (1 - discountPercent / 100)).toFixed(2));

    const cleanExpiry = String(expiryDate).slice(0, 10);
    const cleanBatch = String(batchNo).trim();
    const result = await dbManager.query<{ insertId: number }>(
      `INSERT INTO VENDOR_INVENTORY (vendor_id, medicine_id, batch_no, expiry_date, stock_quantity, unit_price, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [vendorId, medId, cleanBatch, cleanExpiry, qty, effectivePrice]
    );
    const inventoryId = Number(result.insertId);

    res.status(201).json({
      message: 'Batch added to vendor inventory.',
      inventoryId,
      vendorId,
      unitPrice: effectivePrice,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to add inventory batch.' });
  }
}

// Update vendor batch
export async function updateVendorInventory(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const vendorId = req.user!.vendorId!;
  const inventoryId = Number(req.params.inventoryId);
  if (!Number.isInteger(inventoryId) || inventoryId <= 0) {
    res.status(400).json({ error: 'Invalid inventoryId parameter.' });
    return;
  }

  const { batchNo, expiryDate, stockQuantity, isActive } = req.body;
  const qty = Number(stockQuantity);

  if (!batchNo || !String(batchNo).trim()) {
    res.status(400).json({ error: 'batchNo is required.' });
    return;
  }
  if (!expiryDate || !isFutureDate(String(expiryDate))) {
    res.status(400).json({ error: 'expiryDate must be a valid future date.' });
    return;
  }
  if (!Number.isInteger(qty) || qty <= 0) {
    res.status(400).json({ error: 'stockQuantity must be an integer greater than 0.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    // Check batch ownership
    const existing = await dbManager.query<any[]>(
      `SELECT vi.inventory_id, m.brand_name, m.unit_price AS base_price, v.discount_percent
       FROM VENDOR_INVENTORY vi
       JOIN MEDICINES m ON vi.medicine_id = m.medicine_id
       JOIN VENDORS v ON vi.vendor_id = v.vendor_id
       WHERE vi.inventory_id = ? AND vi.vendor_id = ?`,
      [inventoryId, vendorId]
    );

    if (!existing.length) {
      res.status(404).json({ error: 'Inventory batch not found for your pharmacy.' });
      return;
    }

    const basePrice = Number(existing[0].base_price || 0);
    const discountPercent = Number(existing[0].discount_percent || 0);
    const effectivePrice = Number((basePrice * (1 - discountPercent / 100)).toFixed(2));

    const cleanBatch = String(batchNo).trim();
    const cleanExpiry = String(expiryDate).slice(0, 10);
    await dbManager.query(
      `UPDATE VENDOR_INVENTORY
       SET batch_no = ?, expiry_date = ?, stock_quantity = ?, unit_price = ?, is_active = ?
       WHERE inventory_id = ? AND vendor_id = ?`,
      [
        cleanBatch,
        cleanExpiry,
        qty,
        effectivePrice,
        isActive === false ? 0 : 1,
        inventoryId,
        vendorId,
      ]
    );

    res.json({ message: 'Inventory batch updated.', inventoryId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update inventory batch.' });
  }
}

// Delete vendor batch
export async function deleteVendorInventory(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const vendorId = req.user!.vendorId!;
  const inventoryId = Number(req.params.inventoryId);
  if (!Number.isInteger(inventoryId) || inventoryId <= 0) {
    res.status(400).json({ error: 'Invalid inventoryId parameter.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    // Delete owned batch
    const existing = await dbManager.query<any[]>(
      'SELECT inventory_id FROM VENDOR_INVENTORY WHERE inventory_id = ? AND vendor_id = ?',
      [inventoryId, vendorId]
    );

    if (!existing.length) {
      res.status(404).json({ error: 'Inventory batch not found for your pharmacy.' });
      return;
    }

    await dbManager.query(
      'DELETE FROM VENDOR_INVENTORY WHERE inventory_id = ? AND vendor_id = ?',
      [inventoryId, vendorId]
    );

    res.json({ message: 'Inventory batch deleted.', inventoryId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete inventory batch.' });
  }
}

// List vendor orders
export async function getVendorOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    res.json({ orders: await fetchVendorSubOrders(DatabaseManager.getInstance(), req.user!.vendorId!) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch store orders.' });
  }
}

// Vendor dashboard data
export async function getVendorDashboardHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const vendorId = req.user!.vendorId!;
  try {
    const db = DatabaseManager.getInstance();
    const [medicines, inventory, orders, discountRows] = await Promise.all([
      fetchMasterSummary(db),
      fetchVendorInventory(db, vendorId),
      fetchVendorSubOrders(db, vendorId),
      db.queryCamel('SELECT discount_percent, pending_discount_percent FROM VENDORS WHERE vendor_id = ?', [vendorId]),
    ]);
    res.json({
      medicines,
      inventory,
      orders,
      discountProfile: discountRows[0] ?? { discountPercent: 0, pendingDiscountPercent: null },
      stats: {
        totalBatches: inventory.length,
        lowStockCount: inventory.filter((b: any) => b.stockQuantity <= 25 && b.isActive).length,
        pendingSubOrders: orders.filter((o) => o.statusCode === 'PENDING').length,
        totalSales: Number(orders.reduce((sum, o) => sum + Number(o.subTotal || 0), 0).toFixed(2)),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load vendor dashboard.' });
  }
}

// Update sub-order status
export async function updateVendorSubOrderStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const vendorId = req.user!.vendorId!;
  const subOrderId = Number(req.params.subOrderId);
  const nextStatus = String(req.body?.statusCode || '').toUpperCase();

  if (!Number.isInteger(subOrderId) || subOrderId <= 0) {
    res.status(400).json({ error: 'Invalid subOrderId parameter.' });
    return;
  }

  const allowedTransitions: Record<string, string> = {
    PENDING: 'READY_FOR_PICKUP',
  };

  try {
    const dbManager = DatabaseManager.getInstance();
    const rows = await dbManager.query<any[]>(
      'SELECT sub_order_id, status_code FROM SUB_ORDERS WHERE sub_order_id = ? AND vendor_id = ?',
      [subOrderId, vendorId]
    );

    if (!rows.length) {
      res.status(404).json({ error: 'Sub-order not found for your pharmacy.' });
      return;
    }

    const currentStatus = String(rows[0].status_code);
    const expectedNext = allowedTransitions[currentStatus];
    if (!expectedNext || nextStatus !== expectedNext) {
      res.status(400).json({
        error: `Invalid status transition from ${currentStatus} to ${nextStatus || 'UNKNOWN'}.`,
      });
      return;
    }

    await dbManager.query(
      'UPDATE SUB_ORDERS SET status_code = ? WHERE sub_order_id = ? AND vendor_id = ?',
      [nextStatus, subOrderId, vendorId]
    );

    res.json({
      message: `Sub-order #${subOrderId} marked as ${nextStatus}.`,
      subOrderId,
      statusCode: nextStatus,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update sub-order status.' });
  }
}

// Request discount change
export async function requestDiscountChange(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const vendorId = req.user!.vendorId!;
  const requested = Number(req.body?.discountPercent);

  if (!Number.isInteger(requested) || requested < 0 || requested > 5) {
    res.status(400).json({ error: 'discountPercent must be 0 (no discount) or an integer from 1 to 5.' });
    return;
  }

  try {
    const dbManager = DatabaseManager.getInstance();
    const rows = await dbManager.query<any[]>(
      'SELECT discount_percent FROM VENDORS WHERE vendor_id = ?',
      [vendorId]
    );
    if (!rows.length) {
      res.status(404).json({ error: 'Vendor not found.' });
      return;
    }
    if (Number(rows[0].discount_percent) === requested) {
      res.status(400).json({ error: `Your active store discount is already ${requested}%.` });
      return;
    }

    await dbManager.query(
      'UPDATE VENDORS SET pending_discount_percent = ? WHERE vendor_id = ?',
      [requested, vendorId]
    );

    res.json({
      message: `Discount change to ${requested}% submitted to Admin for approval.`,
      pendingDiscountPercent: requested,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to submit discount request.' });
  }
}
