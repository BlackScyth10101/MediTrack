import React, { useEffect, useState } from 'react';
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  Clock,
  Layers,
  CheckCircle2,
  ShoppingBag,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

// Vendor portal displaying pending-license status for unapproved pharmacie...
export default function VendorInventoryPage() {
  const { user, refreshUser } = useAuth();
  const [masterMedicines, setMasterMedicines] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [orders, setOrders] = useState([]);
  const [totalSales, setTotalSales] = useState(0);
  const [discountProfile, setDiscountProfile] = useState({ discountPercent: 0, pendingDiscountPercent: null });
  const [requestedDiscount, setRequestedDiscount] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const [medicineId, setMedicineId] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [stockQuantity, setStockQuantity] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [stockAlerts, setStockAlerts] = useState({ finished: [], expired: [] });
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [dismissedAlertKey, setDismissedAlertKey] = useState('');

  const isExpiredBatch = (dateStr) => {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return parsed <= today;
  };
  const discountPct = Number(discountProfile?.discountPercent ?? user?.discountPercent ?? 0);
  const selectedMasterMed = masterMedicines.find((m) => String(m.medicineId) === String(medicineId));
  const autoStorePrice = selectedMasterMed
    ? (Number(selectedMasterMed.unitPrice || 0) * (1 - discountPct / 100)).toFixed(2)
    : '—';

  // Loads master catalog options, batches, and store sub-orders via Dashboar...
  const loadData = async () => {
    if (!user?.isApproved) return;
    setError('');
    try {
      const dash = await api.getVendorDashboard();
      const inv = dash.inventory || [];
      setMasterMedicines(dash.medicines || []);
      setInventory(inv);
      const finished = inv.filter((r) => Number(r.stockQuantity) <= 0);
      const expired = inv.filter((r) => isExpiredBatch(r.expiryDate));
      const nextKey = `${finished.map((r) => r.inventoryId).join(',')}|${expired.map((r) => r.inventoryId).join(',')}`;
      if ((finished.length > 0 || expired.length > 0) && nextKey !== dismissedAlertKey) {
        setStockAlerts({ finished, expired });
        setAlertModalOpen(true);
      }
      setOrders(dash.orders || []);
      setTotalSales(Number(dash.stats?.totalSales || 0));
      if (dash.discountProfile) {
        setDiscountProfile(dash.discountProfile);
        setRequestedDiscount(Number(dash.discountProfile.pendingDiscountPercent ?? dash.discountProfile.discountPercent ?? 0));
      }
      if (!medicineId && dash.medicines?.length) {
        setMedicineId(String(dash.medicines[0].medicineId));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Advances a sub-order fulfillment status (PENDING -> SHIPPED -> DELIVERED).
  const handleFulfillmentAdvance = async (subOrderId, nextStatus) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.updateVendorSubOrderStatus(subOrderId, nextStatus);
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Sync latest approval status on mount in case an Admin verified this pharmacy
  useEffect(() => {
    refreshUser().catch(() => {});
  }, []);

  // Fetch store inventory & orders once approved
  useEffect(() => {
    loadData();
  }, [user?.isApproved]);

  // Polls /api/auth/me manually and shows feedback if the license is still p...
  const handleCheckApproval = async () => {
    setCheckingStatus(true);
    setStatusNotice('');
    try {
      const updated = await refreshUser();
      if (updated && !updated.isApproved) {
        setStatusNotice(
          `Checked at ${new Date().toLocaleTimeString()}: Still pending Administrator approval. An Admin must approve your license from the Admin portal first.`
        );
      }
    } catch (err) {
      setStatusNotice(err.message || 'Unable to check verification status.');
    } finally {
      setCheckingStatus(false);
    }
  };

  // Submits a discount change request (0% or 1–5%) to Admin for approval.
  const handleRequestDiscount = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.requestVendorDiscount(Number(requestedDiscount));
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Clears the batch add/edit form back to initial state.
  const resetForm = () => {
    setEditingId(null);
    setBatchNo('');
    setExpiryDate('');
    setStockQuantity('');
  };

  // Creates a new batch or updates an existing batch owned by this pharmacy.
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      if (editingId) {
        await api.updateVendorInventory(editingId, {
          batchNo,
          expiryDate,
          stockQuantity: Number(stockQuantity),
        });
        setSuccess('Inventory batch updated successfully.');
      } else {
        await api.addVendorInventory({
          medicineId: Number(medicineId),
          batchNo,
          expiryDate,
          stockQuantity: Number(stockQuantity),
        });
        setSuccess('New batch linked to master drug catalog.');
      }
      resetForm();
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Populates the batch form with an existing row's values for editing.
  const startEdit = (row) => {
    setEditingId(row.inventoryId);
    setMedicineId(String(row.medicineId));
    setBatchNo(row.batchNo);
    setExpiryDate(row.expiryDate);
    setStockQuantity(String(row.stockQuantity));
  };

  // Deletes an inventory batch belonging to the authenticated pharmacy.
  const handleDelete = async (inventoryId) => {
    setError('');
    setSuccess('');
    try {
      await api.deleteVendorInventory(inventoryId);
      setSuccess('Inventory batch deleted.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const totalUnits = inventory.reduce((sum, item) => sum + item.stockQuantity, 0);

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>{user?.pharmacyName || 'Pharmacy Portal'}</h1>
            <p style={{ color: '#cbd5e1', fontSize: '13.5px', marginTop: '4px' }}>
              DGDA License:{' '}
              <code style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}>
                {user?.tradeLicenseNo || 'Pending sync'}
              </code>
            </p>
          </div>
          <span className={`pill ${user?.isApproved ? 'pill-emerald' : 'pill-amber'}`}>
            {user?.isApproved ? <ShieldCheck size={14} /> : <Clock size={14} />}
            {user?.isApproved ? 'Verified Pharmacy' : 'Pending Verification'}
          </span>
        </div>
      </section>

      <div className="container">
        {!user?.isApproved ? (
          <div className="pending-banner">
            <div className="flex-row" style={{ marginBottom: '8px' }}>
              <Clock size={22} color="#b45309" />
              <h3 style={{ margin: 0 }}>Pending Admin Verification</h3>
            </div>
            <p style={{ fontSize: '14px' }}>
              Your pharmacy trade license (<code>{user?.tradeLicenseNo || 'submitted'}</code>) is awaiting Admin
              verification. Inventory management remains locked until an administrator approves your
              license.
            </p>
            <div className="stepper">
              <span className="step-node">
                <CheckCircle2 size={14} color="#059669" /> 1. Pharmacy Registered
              </span>
              <span className="step-node">
                <Clock size={14} color="#d97706" /> 2. DGDA License Review (Current)
              </span>
              <span className="step-node" style={{ opacity: 0.65 }}>
                3. Inventory Console Unlocked
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleCheckApproval}
                disabled={checkingStatus}
              >
                {checkingStatus ? 'Checking...' : 'Check Verification Status'}
              </button>
            </div>
            {statusNotice && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.85)',
                  border: '1px solid #f59e0b',
                  fontSize: '13px',
                  fontWeight: 600,
                }}
              >
                {statusNotice}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))' }}>
              <div className="stat-card">
                <div className="stat-icon navy">
                  <Package size={22} />
                </div>
                <div>
                  <div className="stat-value">{inventory.length}</div>
                  <div className="stat-label">Active Stock Batches</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon teal">
                  <Layers size={22} />
                </div>
                <div>
                  <div className="stat-value">{totalUnits}</div>
                  <div className="stat-label">Total Units Listed</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon amber">
                  <ShoppingBag size={22} />
                </div>
                <div>
                  <div className="stat-value">{orders.length}</div>
                  <div className="stat-label">Customer Orders</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon teal">
                  <CheckCircle2 size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: '#0e8a7d' }}>
                    Tk {totalSales.toFixed(2)}
                  </div>
                  <div className="stat-label">Total Product Sales</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon navy">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <div className="stat-value" style={{ color: '#0b3b66' }}>
                    Tk {(totalSales * 0.97).toFixed(2)}
                  </div>
                  <div className="stat-label">Net Sales</div>
                </div>
              </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="card">
              <div className="card-header">
                <h3 style={{ margin: 0 }}>Store Discount Settings (Admin Approval Required)</h3>
                <span className="pill pill-emerald">
                  Active Discount: {discountPct > 0 ? `${discountPct}% OFF` : '0% (No Discount)'}
                </span>
              </div>
              <form onSubmit={handleRequestDiscount} style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <label htmlFor="vendor-discount-select" style={{ margin: 0, fontWeight: 600, fontSize: '13.5px' }}>
                  Apply New Discount:
                </label>
                <select
                  id="vendor-discount-select"
                  value={requestedDiscount}
                  onChange={(e) => setRequestedDiscount(Number(e.target.value))}
                  style={{ width: 'auto', minWidth: '170px' }}
                >
                  <option value={0}>0% (No Discount)</option>
                  {[1, 2, 3, 4, 5].map((pct) => (
                    <option key={pct} value={pct}>
                      {pct}% OFF
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="btn btn-teal btn-sm"
                  disabled={Number(requestedDiscount) === discountPct}
                >
                  Apply to Admin
                </button>
                {discountProfile?.pendingDiscountPercent != null && (
                  <span className="pill pill-amber">
                    Pending Admin Approval: {discountProfile.pendingDiscountPercent}% OFF
                  </span>
                )}
              </form>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 style={{ margin: 0 }}>
                  {editingId ? `Edit Batch #${editingId}` : 'Link Physical Stock to Master Drug'}
                </h3>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Master Medicine</label>
                    <select
                      value={medicineId}
                      onChange={(e) => setMedicineId(e.target.value)}
                      disabled={Boolean(editingId)}
                      required
                    >
                      {masterMedicines.map((m) => (
                        <option key={m.medicineId} value={m.medicineId}>
                          {m.brandName} ({m.genericName} {m.dosageStrength})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Batch Number</label>
                    <input
                      type="text"
                      required
                      value={batchNo}
                      onChange={(e) => setBatchNo(e.target.value)}
                      placeholder="e.g., BCH-2027-01"
                    />
                  </div>

                  <div className="form-group">
                    <label>Expiry Date (Future)</label>
                    <input
                      type="date"
                      required
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>Stock Quantity</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                      placeholder="e.g., 50"
                    />
                  </div>

                  <div className="form-group">
                    <label>MRP Rate</label>
                    <input
                      type="text"
                      readOnly
                      value={`Tk ${autoStorePrice}`}
                      style={{ background: '#f8fafc', fontWeight: 700, color: '#0e8a7d' }}
                    />
                  </div>
                </div>

                <div className="flex-row">
                  <button type="submit" className="btn btn-teal">
                    <Plus size={16} />
                    {editingId ? 'Save Changes' : 'Add Batch to Store'}
                  </button>
                  {editingId && (
                    <button type="button" className="btn btn-outline" onClick={resetForm}>
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 style={{ margin: 0 }}>Customer Orders for Your Store ({orders.length})</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={loadData}>
                  Refresh Orders
                </button>
              </div>
              {orders.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: '14px' }}>
                  No customer orders for your pharmacy yet.
                </p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer &amp; Address</th>
                        <th>Purchased Items</th>
                        <th>Payment</th>
                        <th>Progress</th>
                        <th>Store Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.subOrderId}>
                          <td>
                            <strong>Order #{order.orderId}</strong>
                          </td>
                          <td>
                            <strong>{order.customerName}</strong>
                            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                              {order.deliveryAddress}
                            </div>
                            {order.customerPhone && (
                              <div style={{ fontSize: '12px', color: '#0e8a7d', fontWeight: 600 }}>
                                {order.customerPhone}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              {order.items.map((it) => (
                                <div key={it.itemId} style={{ fontSize: '12.5px' }}>
                                  <strong>{it.brandName}</strong> × {it.quantity} (
                                  <code>{it.batchAllocated}</code>) — Tk {it.unitPrice.toFixed(2)}
                                </div>
                              ))}
                              {order.specializedSurcharge > 0 && (
                                <div style={{ fontSize: '11.5px', color: '#0f766e', fontWeight: 600 }}>
                                  + Handling Surcharge: Tk {order.specializedSurcharge.toFixed(2)}
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <span className="pill pill-emerald">
                              {order.orderState} • {order.paymentStatus}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                              <span
                                className={`pill ${
                                  order.statusCode === 'DELIVERED'
                                    ? 'pill-emerald'
                                    : order.statusCode === 'COLLECTED' || order.statusCode === 'READY_FOR_PICKUP'
                                    ? 'pill-teal'
                                    : 'pill-amber'
                                }`}
                              >
                                {order.statusCode}
                              </span>
                              {order.statusCode === 'PENDING' && (
                                <button
                                  type="button"
                                  className="btn btn-teal btn-sm"
                                  onClick={() =>
                                    handleFulfillmentAdvance(order.subOrderId, 'READY_FOR_PICKUP')
                                  }
                                >
                                  Mark Ready for Pickup
                                </button>
                              )}
                            </div>
                          </td>
                          <td>
                            <strong>Tk {order.subTotal.toFixed(2)}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3 style={{ margin: 0 }}>Your Pharmacy Stock Batches</h3>
              </div>
              {inventory.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No inventory batches added yet.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Batch No</th>
                        <th>Expiry Date</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventory.map((row) => (
                        <tr key={row.inventoryId}>
                          <td>
                            <strong>{row.brandName}</strong>
                            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                              {row.genericName} • {row.dosageStrength}
                            </div>
                          </td>
                          <td>
                            <code>{row.batchNo}</code>
                          </td>
                          <td>
                            {row.expiryDate}
                            {isExpiredBatch(row.expiryDate) && (
                              <span
                                className="pill"
                                style={{ background: '#fee2e2', color: '#b91c1c', marginLeft: '6px' }}
                              >
                                Expired
                              </span>
                            )}
                          </td>
                          <td>
                            <span
                              className="pill"
                              style={
                                row.stockQuantity <= 0
                                  ? { background: '#fee2e2', color: '#b91c1c', fontWeight: 700 }
                                  : undefined
                              }
                            >
                              {row.stockQuantity <= 0 ? 'Finished (0 units)' : `${row.stockQuantity} units`}
                            </span>
                          </td>
                          <td>
                            <strong>Tk {row.unitPrice.toFixed(2)}</strong>
                            {row.discountPercent > 0 && (
                              <span style={{ fontSize: '11.5px', color: '#0e8a7d', fontWeight: 700, marginLeft: '6px' }}>
                                (-{row.discountPercent}%)
                              </span>
                            )}
                          </td>
                          <td>
                            <div className="flex-row">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => startEdit(row)}
                              >
                                <Pencil size={13} />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDelete(row.inventoryId)}
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {alertModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div
            className="card"
            style={{ maxWidth: '480px', width: '100%', margin: 0, border: '2px solid #dc2626' }}
          >
            <div className="card-header" style={{ marginBottom: '10px' }}>
              <h3 style={{ margin: 0, color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={20} color="#dc2626" />
                Inventory Alert
              </h3>
            </div>

            {stockAlerts.finished.length > 0 && (
              <div style={{ marginBottom: '12px' }}>
                <strong style={{ fontSize: '13.5px', color: '#b91c1c' }}>
                  Finished / Out of Stock (0 units left):
                </strong>
                <ul style={{ margin: '6px 0 0 18px', fontSize: '13px', color: 'var(--navy)' }}>
                  {stockAlerts.finished.map((item) => (
                    <li key={`fin-${item.inventoryId}`}>
                      <strong>{item.brandName}</strong> (Batch <code>{item.batchNo}</code>) is finished!
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {stockAlerts.expired.length > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <strong style={{ fontSize: '13.5px', color: '#b91c1c' }}>
                  Expired Batches:
                </strong>
                <ul style={{ margin: '6px 0 0 18px', fontSize: '13px', color: 'var(--navy)' }}>
                  {stockAlerts.expired.map((item) => (
                    <li key={`exp-${item.inventoryId}`}>
                      <strong>{item.brandName}</strong> (Batch <code>{item.batchNo}</code>) expired on{' '}
                      {item.expiryDate}!
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              className="btn btn-teal"
              style={{ width: '100%' }}
              onClick={() => {
                const key = `${stockAlerts.finished.map((r) => r.inventoryId).join(',')}|${stockAlerts.expired
                  .map((r) => r.inventoryId)
                  .join(',')}`;
                setDismissedAlertKey(key);
                setAlertModalOpen(false);
              }}
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
