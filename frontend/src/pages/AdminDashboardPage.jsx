import React, { useEffect, useState } from 'react';
import {
  UserCog,
  ShieldCheck,
  Pill,
  Clock,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  ShoppingBag,
  Building2,
} from 'lucide-react';
import { api } from '../services/api';

// Admin Governance dashboard for reviewing customer orders, verifying pend...
export default function AdminDashboardPage() {
  const [pendingVendors, setPendingVendors] = useState([]);
  const [pendingDiscountRequests, setPendingDiscountRequests] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ totalProductSales: 0, totalPlatformFees: 0, totalVendorCommission: 0, totalAdminIncome: 0 });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [editingMedId, setEditingMedId] = useState(null);
  const [genericName, setGenericName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [dosageStrength, setDosageStrength] = useState('');
  const [therapeuticCategory, setTherapeuticCategory] = useState('');
  const [contraindications, setContraindications] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [packInfo, setPackInfo] = useState('');
  const [imageUrl, setImageUrl] = useState('/medicines/tablet-pack.svg');
  const [indications, setIndications] = useState('');
  const [pharmacology, setPharmacology] = useState('');
  const [dosageAdmin, setDosageAdmin] = useState('');
  const [interaction, setInteraction] = useState('');
  const [sideEffects, setSideEffects] = useState('');
  const [pregnancyLactation, setPregnancyLactation] = useState('');
  const [precautions, setPrecautions] = useState('');
  const [overdoseEffects, setOverdoseEffects] = useState('');
  const [storageConditions, setStorageConditions] = useState('');

  // Fetches pending vendor applications, master medicines, and all customer...
  const loadAdminData = async () => {
    setError('');
    try {
      const [dashRes, orderRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminOrders(),
      ]);
      setPendingVendors(dashRes.pendingVendors || []);
      setPendingDiscountRequests(dashRes.pendingDiscountRequests || []);
      setMedicines(dashRes.medicines || []);
      setOrders(orderRes.orders || []);
      setStats(dashRes.stats || { totalProductSales: 0, totalPlatformFees: 0, totalVendorCommission: 0, totalAdminIncome: 0 });
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  // Approves a pending pharmacy's trade license and refreshes dashboard data.
  const handleApproveVendor = async (vendorId) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.verifyVendor(vendorId);
      setSuccess(res.message);
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Approves or rejects a vendor's discount adjustment request.
  const handleReviewDiscount = async (vendorId, approve) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.reviewVendorDiscount(vendorId, approve);
      setSuccess(res.message);
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Resets the Master Drug Catalog form fields and exits edit mode.
  const resetMedForm = () => {
    setEditingMedId(null);
    setGenericName('');
    setBrandName('');
    setDosageStrength('');
    setTherapeuticCategory('');
    setContraindications('');
    setUnitPrice('');
    setManufacturer('');
    setPackInfo('');
    setImageUrl('/medicines/tablet-pack.svg');
    setIndications('');
    setPharmacology('');
    setDosageAdmin('');
    setInteraction('');
    setSideEffects('');
    setPregnancyLactation('');
    setPrecautions('');
    setOverdoseEffects('');
    setStorageConditions('');
  };

  // Saves a new master drug or updates an existing drug in the Master Catalog.
  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const payload = {
      genericName,
      brandName,
      dosageStrength,
      therapeuticCategory,
      contraindications,
      unitPrice: Number(unitPrice),
      manufacturer,
      packInfo,
      imageUrl,
      indications,
      pharmacology,
      dosageAdmin,
      interaction,
      sideEffects,
      pregnancyLactation,
      precautions,
      overdoseEffects,
      storageConditions,
    };

    try {
      if (editingMedId) {
        await api.updateMedicine(editingMedId, payload);
        setSuccess('Master medicine updated in catalog.');
      } else {
        await api.createMedicine(payload);
        setSuccess('Master medicine added to catalog.');
      }
      resetMedForm();
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Loads an existing master medicine into the form for editing.
  const startEditMedicine = (m) => {
    setEditingMedId(m.medicineId);
    setGenericName(m.genericName || '');
    setBrandName(m.brandName || '');
    setDosageStrength(m.dosageStrength || '');
    setTherapeuticCategory(m.therapeuticCategory || '');
    setContraindications(m.contraindications || '');
    setUnitPrice(m.unitPrice != null ? String(m.unitPrice) : '');
    setManufacturer(m.manufacturer || '');
    setPackInfo(m.packInfo || '');
    setImageUrl(m.imageUrl || '/medicines/tablet-pack.svg');
    setIndications(m.indications || '');
    setPharmacology(m.pharmacology || '');
    setDosageAdmin(m.dosageAdmin || '');
    setInteraction(m.interaction || '');
    setSideEffects(m.sideEffects || '');
    setPregnancyLactation(m.pregnancyLactation || '');
    setPrecautions(m.precautions || '');
    setOverdoseEffects(m.overdoseEffects || '');
    setStorageConditions(m.storageConditions || '');
  };

  // Deletes a master medicine (fails cleanly with 409 if referenced by stock...
  const handleDeleteMedicine = async (medicineId) => {
    setError('');
    setSuccess('');
    try {
      await api.deleteMedicine(medicineId);
      setSuccess('Master medicine deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>Admin Governance Portal</h1>
          </div>
          <span className="topbar-pill">Administrator</span>
        </div>
      </section>

      <div className="container">
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-icon amber">
              <Clock size={22} />
            </div>
            <div>
              <div className="stat-value">{pendingVendors.length}</div>
              <div className="stat-label">Pending License Approvals</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon teal">
              <Pill size={22} />
            </div>
            <div>
              <div className="stat-value">{medicines.length}</div>
              <div className="stat-label">Curated Master Drugs</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon navy">
              <ShoppingBag size={22} />
            </div>
            <div>
              <div className="stat-value">{orders.length}</div>
              <div className="stat-label">Customer Orders</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Total Sales &amp; Platform Revenue</h3>
          </div>
          <div className="stat-grid" style={{ marginBottom: 0 }}>
            <div className="stat-card">
              <div>
                <div className="stat-value" style={{ color: '#0e8a7d' }}>
                  Tk {Number(stats.totalProductSales || 0).toFixed(2)}
                </div>
                <div className="stat-label">Total Product Sales (All Vendors)</div>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-value" style={{ color: '#0b3b66' }}>
                  Tk {Number(stats.totalPlatformFees || 0).toFixed(2)}
                </div>
                <div className="stat-label">Admin Platform Fees (Tk 15 / order)</div>
              </div>
            </div>
            <div className="stat-card">
              <div>
                <div className="stat-value" style={{ color: '#b45309' }}>
                  Tk {Number(stats.totalVendorCommission || 0).toFixed(2)}
                </div>
                <div className="stat-label">Total Commission</div>
              </div>
            </div>
            <div className="stat-card" style={{ borderColor: '#0e8a7d', background: '#f0fdfa' }}>
              <div>
                <div className="stat-value" style={{ color: '#0e8a7d' }}>
                  Tk {Number(stats.totalAdminIncome ?? (Number(stats.totalPlatformFees || 0) + Number(stats.totalVendorCommission || 0))).toFixed(2)}
                </div>
                <div className="stat-label">Total Revenue</div>
              </div>
            </div>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Customer Orders ({orders.length})</h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadAdminData}>
              Refresh Orders
            </button>
          </div>
          {orders.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '14px' }}>
              No customer orders have been placed yet.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Items &amp; Pharmacies</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.orderId}>
                      <td>
                        <strong>#{order.orderId}</strong>
                      </td>
                      <td>
                        <strong>{order.customerName}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                          {order.customerEmail}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                          {order.deliveryAddress}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          {order.items.map((it) => (
                            <div key={it.itemId} style={{ fontSize: '12.5px' }}>
                              <strong>{it.brandName}</strong> × {it.quantity} (
                              <code>{it.batchAllocated}</code>) —{' '}
                              <span style={{ color: 'var(--teal-dark)', fontWeight: 600 }}>
                                <Building2 size={12} style={{ verticalAlign: 'middle' }} />{' '}
                                {it.pharmacyName}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span className="pill pill-emerald">
                          {order.orderState} • {order.paymentStatus}
                        </span>
                      </td>
                      <td>
                        <strong>Tk {order.totalAmount.toFixed(2)}</strong>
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
            <h3 style={{ margin: 0 }}>Pending Vendor License Verifications</h3>
            <span className="pill pill-amber">{pendingVendors.length} awaiting review</span>
          </div>
          {pendingVendors.length === 0 ? (
            <div className="flex-row" style={{ color: 'var(--muted)', fontSize: '14px' }}>
              <CheckCircle2 size={18} color="#059669" />
              All registered pharmacies have been verified.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Pharmacy Name</th>
                    <th>Trade License No</th>
                    <th>Email</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingVendors.map((v) => (
                    <tr key={v.vendorId}>
                      <td>
                        <strong>{v.pharmacyName}</strong>
                      </td>
                      <td>
                        <code>{v.tradeLicenseNo}</code>
                      </td>
                      <td>{v.email}{v.phone ? ` • ${v.phone}` : ''}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => handleApproveVendor(v.vendorId)}
                        >
                          <ShieldCheck size={14} />
                          Approve License
                        </button>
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
            <h3 style={{ margin: 0 }}>Pending Discount Adjustment Requests</h3>
            <span className="pill pill-amber">{pendingDiscountRequests.length} awaiting review</span>
          </div>
          {pendingDiscountRequests.length === 0 ? (
            <div className="flex-row" style={{ color: 'var(--muted)', fontSize: '14px' }}>
              <CheckCircle2 size={18} color="#059669" />
              No pending vendor discount change requests.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Pharmacy Name</th>
                    <th>Current Discount</th>
                    <th>Requested Discount</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingDiscountRequests.map((req) => (
                    <tr key={req.vendorId}>
                      <td>
                        <strong>{req.pharmacyName}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{req.email}</div>
                      </td>
                      <td>
                        <span className="pill">{req.discountPercent}%</span>
                      </td>
                      <td>
                        <span className="pill pill-navy">{req.pendingDiscountPercent}%</span>
                      </td>
                      <td>
                        <div className="flex-row">
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => handleReviewDiscount(req.vendorId, true)}
                          >
                            <CheckCircle2 size={14} />
                            Approve &amp; Adjust Prices
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleReviewDiscount(req.vendorId, false)}
                          >
                            Reject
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

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>
              {editingMedId ? `Edit Master Drug #${editingMedId}` : 'Add Master Drug'}
            </h3>
          </div>
          <form onSubmit={handleSaveMedicine}>
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <div className="form-group">
                <label>Generic Name</label>
                <input
                  type="text"
                  required
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  placeholder="e.g., Amoxicillin"
                />
              </div>
              <div className="form-group">
                <label>Brand Name</label>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g., Moxacil"
                />
              </div>
              <div className="form-group">
                <label>Dosage Strength</label>
                <input
                  type="text"
                  required
                  value={dosageStrength}
                  onChange={(e) => setDosageStrength(e.target.value)}
                  placeholder="e.g., 500mg"
                />
              </div>
              <div className="form-group">
                <label>Therapeutic Category</label>
                <input
                  type="text"
                  required
                  value={therapeuticCategory}
                  onChange={(e) => setTherapeuticCategory(e.target.value)}
                  placeholder="e.g., Beta-Lactam Antibiotic"
                />
              </div>
              <div className="form-group">
                <label>Manufacturer</label>
                <input
                  type="text"
                  required
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  placeholder="e.g., Square Pharmaceuticals PLC"
                />
              </div>
              <div className="form-group">
                <label>Fixed Unit Price (Tk)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="e.g., 12.00"
                />
              </div>
              <div className="form-group">
                <label>Pack / Strip Info</label>
                <input
                  type="text"
                  required
                  value={packInfo}
                  onChange={(e) => setPackInfo(e.target.value)}
                  placeholder="e.g., 1 x 10: Tk 120.00"
                />
              </div>
              <div className="form-group">
                <label>Product Pack Image</label>
                <select value={imageUrl} onChange={(e) => setImageUrl(e.target.value)}>
                  <option value="/medicines/tablet-pack.svg">Tablet Pack</option>
                  <option value="/medicines/capsule-pack.svg">Capsule Pack</option>
                  <option value="/medicines/syrup-bottle.svg">Syrup Bottle</option>
                  <option value="/medicines/vitamin-d3.svg">Vitamin D3 Capsule Pack</option>
                  <option value="/medicines/insulin-pen.svg">Insulin Cold-Chain Pen</option>
                  <option value="/medicines/inhaler-pack.svg">Inhaler Pack</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>About this item</label>
              <textarea
                rows={3}
                required
                value={indications}
                onChange={(e) => setIndications(e.target.value)}
                placeholder="Describe what the medicine is used for, key benefits, and clinical indications..."
              />
            </div>

            <div className="form-group">
              <label>Contraindications</label>
              <textarea
                rows={2}
                required
                value={contraindications}
                onChange={(e) => setContraindications(e.target.value)}
                placeholder="Clinical contraindications & warnings"
              />
            </div>

            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <div className="form-group">
                <label>Pharmacology</label>
                <textarea
                  rows={3}
                  value={pharmacology}
                  onChange={(e) => setPharmacology(e.target.value)}
                  placeholder="Mechanism of action, absorption, half-life..."
                />
              </div>
              <div className="form-group">
                <label>Dosage &amp; Administration</label>
                <textarea
                  rows={3}
                  value={dosageAdmin}
                  onChange={(e) => setDosageAdmin(e.target.value)}
                  placeholder="Adult/child dosing and administration instructions..."
                />
              </div>
              <div className="form-group">
                <label>Drug Interactions</label>
                <textarea
                  rows={3}
                  value={interaction}
                  onChange={(e) => setInteraction(e.target.value)}
                  placeholder="Drug or food interactions..."
                />
              </div>
              <div className="form-group">
                <label>Side Effects</label>
                <textarea
                  rows={3}
                  value={sideEffects}
                  onChange={(e) => setSideEffects(e.target.value)}
                  placeholder="Common or acute side effects..."
                />
              </div>
              <div className="form-group">
                <label>Pregnancy &amp; Lactation</label>
                <textarea
                  rows={3}
                  value={pregnancyLactation}
                  onChange={(e) => setPregnancyLactation(e.target.value)}
                  placeholder="Safety guidance during pregnancy & breastfeeding..."
                />
              </div>
              <div className="form-group">
                <label>Precautions &amp; Warnings</label>
                <textarea
                  rows={3}
                  value={precautions}
                  onChange={(e) => setPrecautions(e.target.value)}
                  placeholder="Monitoring and special patient precautions..."
                />
              </div>
              <div className="form-group">
                <label>Overdose Effects</label>
                <textarea
                  rows={3}
                  value={overdoseEffects}
                  onChange={(e) => setOverdoseEffects(e.target.value)}
                  placeholder="Overdose symptoms and management..."
                />
              </div>
              <div className="form-group">
                <label>Storage Conditions</label>
                <textarea
                  rows={3}
                  value={storageConditions}
                  onChange={(e) => setStorageConditions(e.target.value)}
                  placeholder="e.g., Store below 25°C in a dry place protected from light"
                />
              </div>
            </div>

            <div className="flex-row">
              <button type="submit" className="btn btn-teal">
                <Plus size={16} />
                {editingMedId ? 'Update Medicine' : 'Create Medicine'}
              </button>
              {editingMedId && (
                <button type="button" className="btn btn-outline" onClick={resetMedForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Master Drug Catalog ({medicines.length})</h3>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Brand / Generic</th>
                  <th>Dosage</th>
                  <th>Fixed Price</th>
                  <th>Category</th>
                  <th>Contraindications</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {medicines.map((m) => (
                  <tr key={m.medicineId}>
                    <td>
                      <strong>{m.brandName}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                        {m.genericName}
                      </div>
                    </td>
                    <td>
                      <span className="pill pill-navy">{m.dosageStrength}</span>
                    </td>
                    <td>
                      <strong style={{ color: '#0e8a7d' }}>Tk {Number(m.unitPrice || 0).toFixed(2)}</strong>
                    </td>
                    <td>{m.therapeuticCategory}</td>
                    <td style={{ maxWidth: '280px', fontSize: '12.5px', color: 'var(--muted)' }}>
                      {m.contraindications}
                    </td>
                    <td>
                      <div className="flex-row">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => startEditMedicine(m)}
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteMedicine(m.medicineId)}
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
        </div>
      </div>
    </>
  );
}
