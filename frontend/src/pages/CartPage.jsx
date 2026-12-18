import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  LogIn,
  MapPin,
  Minus,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

// Dedicated full-page Cart & Multi-Vendor Checkout view (/cart).
export default function CartPage({ onOrderSuccess }) {
  const { items, updateQuantity, removeItem, clearCart, totalAmount } = useCart();
  const { user, refreshUser } = useAuth();

  const [deliveryTier, setDeliveryTier] = useState('normal');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.deliveryAddress || '');
  const [editingAddress, setEditingAddress] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [addressSavedMsg, setAddressSavedMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    setDeliveryAddress(user?.deliveryAddress || '');
  }, [user?.deliveryAddress]);

  const DELIVERY_FEES = {
    normal: 40,
    saver: 30,
    priority: 60,
  };

  const vendorGroups = Object.values(
    items.reduce((acc, item) => {
      const key = String(item.vendorId || item.pharmacyName || 'Pharmacy');
      if (!acc[key]) {
        acc[key] = {
          key,
          pharmacyName: item.pharmacyName || 'Pharmacy',
          items: [],
        };
      }
      acc[key].items.push(item);
      return acc;
    }, {})
  );

  const DELIVERY_CHARGE = items.length > 0 ? DELIVERY_FEES[deliveryTier] ?? 40 : 0;
  const PLATFORM_FEE = items.length > 0 ? 15 : 0;
  const estimatedGrandTotal = totalAmount + DELIVERY_CHARGE + PLATFORM_FEE;

  const handleSaveAddress = async () => {
    setError('');
    setAddressSavedMsg('');
    setSavingAddress(true);
    try {
      await api.updateDeliveryAddress(deliveryAddress);
      await refreshUser();
      setEditingAddress(false);
      setAddressSavedMsg('Delivery address saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingAddress(false);
    }
  };

  const handleCheckout = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = items.map((i) => ({
        inventoryId: i.inventoryId,
        quantity: i.quantity,
      }));
      const res = await api.checkoutOrder(payload, {
        deliveryTier,
        deliveryAddress,
      });
      setConfirmedOrder(res.order);
      clearCart();
      setDeliveryTier('normal');
      setEditingAddress(false);
      await refreshUser().catch(() => {});
      if (onOrderSuccess) onOrderSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>Your Medicine Cart</h1>
          </div>
          <Link to="/customer" className="btn btn-outline btn-sm">
            <ArrowLeft size={14} />
            Continue Shopping
          </Link>
        </div>
      </section>

      <div className="container" style={{ display: 'grid', gap: '18px' }}>
        {error && <div className="alert alert-error">{error}</div>}

        {confirmedOrder ? (
          <div className="card" style={{ display: 'grid', gap: '14px' }}>
            <div className="alert alert-success" style={{ marginBottom: 0 }}>
              <strong>Order #{confirmedOrder.orderId} Confirmed!</strong> Paid{' '}
              <strong>Tk {confirmedOrder.totalAmount.toFixed(2)}</strong>
              {confirmedOrder.deliveryDescription && (
                <span> — {confirmedOrder.deliveryDescription} (goes to Rider)</span>
              )}
              .
            </div>
            {Array.isArray(confirmedOrder.subOrders) && confirmedOrder.subOrders.length > 0 && (
              <div style={{ display: 'grid', gap: '8px' }}>
                {confirmedOrder.subOrders.map((sub) => (
                  <div
                    key={sub.subOrderId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid var(--border)',
                      fontSize: '13px',
                    }}
                  >
                    <strong>{sub.pharmacyName}</strong>
                    {sub.specializedSurcharge > 0 && (
                      <span style={{ color: '#0e8a7d', fontWeight: 700, marginLeft: '8px' }}>
                        (+Tk {sub.specializedSurcharge.toFixed(2)})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <Link to="/orders" className="btn btn-teal btn-sm">
                View My Orders
              </Link>
              <Link to="/customer" className="btn btn-outline btn-sm">
                Back to Catalog
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '44px 20px' }}>
            <ShoppingBag size={38} color="#94a3b8" style={{ marginBottom: '10px' }} />
            <h3 style={{ margin: '0 0 16px 0' }}>Your cart is empty</h3>
            <Link to="/customer" className="btn btn-teal btn-sm">
              Browse Medicines
            </Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: '20px', alignItems: 'start' }}>
            {/* Cart Items Grouped by Pharmacy */}
            <div style={{ display: 'grid', gap: '16px' }}>
              {vendorGroups.map((group) => (
                <div key={group.key} className="card" style={{ display: 'grid', gap: '14px' }}>
                  <div className="card-header" style={{ marginBottom: 0 }}>
                    <strong style={{ fontSize: '16px', color: '#0e8a7d' }}>
                      {group.pharmacyName}
                    </strong>
                    <span className="pill pill-navy">{group.items.length} item(s)</span>
                  </div>

                  {group.items.map((item) => (
                    <div
                      key={item.inventoryId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '14px',
                        paddingBottom: '12px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ fontSize: '15.5px', color: 'var(--navy)' }}>
                          {item.brandName}
                        </strong>
                        <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                          {item.genericName} • {item.dosageStrength}
                        </div>
                        <div style={{ fontSize: '12px', color: '#0e8a7d', fontWeight: 600, marginTop: '2px' }}>
                          Batch <code>{item.batchNo}</code>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => updateQuantity(item.inventoryId, item.quantity - 1)}
                          >
                            <Minus size={13} />
                          </button>
                          <strong style={{ minWidth: '24px', textAlign: 'center' }}>{item.quantity}</strong>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => updateQuantity(item.inventoryId, item.quantity + 1)}
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <strong style={{ minWidth: '76px', textAlign: 'right', color: 'var(--navy)' }}>
                          Tk {(item.unitPrice * item.quantity).toFixed(2)}
                        </strong>

                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => removeItem(item.inventoryId)}
                          title="Remove item"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Order Summary & Checkout */}
            <div className="card" style={{ display: 'grid', gap: '12px' }}>
              <h3 style={{ margin: 0 }}>Order Summary</h3>

              {user?.role === 'CUSTOMER' && (
                <div className="delivery-box" style={{ flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--muted)', fontWeight: 700 }}>
                      <MapPin size={14} color="#0e8a7d" />
                      DELIVERY ADDRESS
                    </span>
                    {!editingAddress && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '2px 8px', fontSize: '11.5px' }}
                        onClick={() => {
                          setAddressSavedMsg('');
                          setEditingAddress(true);
                        }}
                      >
                        <Pencil size={11} />
                        Edit
                      </button>
                    )}
                  </div>

                  {editingAddress ? (
                    <div style={{ display: 'grid', gap: '8px', width: '100%' }}>
                      <textarea
                        rows={2}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Enter house, road, area, city..."
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          fontSize: '12.5px',
                          fontFamily: 'inherit',
                          resize: 'vertical',
                        }}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-teal btn-sm"
                          disabled={savingAddress}
                          onClick={handleSaveAddress}
                        >
                          {savingAddress ? 'Saving...' : 'Save Address'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setDeliveryAddress(user?.deliveryAddress || '');
                            setEditingAddress(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '12.5px', lineHeight: 1.45 }}>
                      {deliveryAddress || 'No address set — click Edit to add one.'}
                    </div>
                  )}

                  {addressSavedMsg && (
                    <div style={{ fontSize: '11.5px', color: '#059669', fontWeight: 600 }}>
                      {addressSavedMsg}
                    </div>
                  )}
                </div>
              )}

              <div className="card-header" style={{ marginBottom: 0 }}>
                <span style={{ color: 'var(--muted)', fontWeight: 600 }}>Items Subtotal</span>
                <strong style={{ fontSize: '16px', color: 'var(--navy)' }}>
                  Tk {totalAmount.toFixed(2)}
                </strong>
              </div>

              {user?.role === 'CUSTOMER' && (
                <div style={{ display: 'grid', gap: '8px', padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase' }}>
                    Delivery Speed (Goes to Rider)
                  </div>
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                    <span>
                      <input
                        type="radio"
                        name="deliveryTier"
                        checked={deliveryTier === 'saver'}
                        onChange={() => setDeliveryTier('saver')}
                        style={{ marginRight: '8px' }}
                      />
                      Saver Delivery (1 hour 30 min)
                    </span>
                    <strong>Tk 30.00</strong>
                  </label>
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                    <span>
                      <input
                        type="radio"
                        name="deliveryTier"
                        checked={deliveryTier === 'normal'}
                        onChange={() => setDeliveryTier('normal')}
                        style={{ marginRight: '8px' }}
                      />
                      Normal Delivery (1 hour)
                    </span>
                    <strong>Tk 40.00</strong>
                  </label>
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                    <span>
                      <input
                        type="radio"
                        name="deliveryTier"
                        checked={deliveryTier === 'priority'}
                        onChange={() => setDeliveryTier('priority')}
                        style={{ marginRight: '8px' }}
                      />
                      Priority Delivery (45 min)
                    </span>
                    <strong>Tk 60.00</strong>
                  </label>
                </div>
              )}

              <div className="card-header" style={{ marginBottom: 0 }}>
                <span style={{ color: 'var(--muted)', fontWeight: 600, fontSize: '13.5px' }}>
                  Delivery Charge (Rider Fee)
                </span>
                <strong style={{ fontSize: '15px', color: 'var(--navy)' }}>
                  +Tk {DELIVERY_CHARGE.toFixed(2)}
                </strong>
              </div>

              <div className="card-header" style={{ marginBottom: 0 }}>
                <span style={{ color: 'var(--muted)', fontWeight: 600, fontSize: '13.5px' }}>
                  Platform Fee (Admin)
                </span>
                <strong style={{ fontSize: '15px', color: 'var(--navy)' }}>
                  +Tk {PLATFORM_FEE.toFixed(2)}
                </strong>
              </div>

              <div
                className="card-header"
                style={{
                  marginBottom: 0,
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border)',
                }}
              >
                <span style={{ color: 'var(--navy)', fontWeight: 700 }}>Order Total</span>
                <strong style={{ fontSize: '20px', color: 'var(--navy)' }}>
                  Tk {estimatedGrandTotal.toFixed(2)}
                </strong>
              </div>

              {!user ? (
                <Link to="/login" className="btn btn-teal" style={{ width: '100%' }}>
                  <LogIn size={16} />
                  Sign In as Customer to Checkout
                </Link>
              ) : user.role !== 'CUSTOMER' ? (
                <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                  Switch to a Customer account to place orders.
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-teal"
                  style={{ width: '100%', padding: '12px' }}
                  disabled={submitting}
                  onClick={handleCheckout}
                >
                  <CheckCircle2 size={16} />
                  {submitting ? 'Placing Order...' : 'Place Order'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
