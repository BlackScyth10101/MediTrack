import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ShoppingBag, ArrowLeft, Building2, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

// Customer order history view displaying confirmed orders, pharmacies, bat...
export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load the logged-in customer's past orders on mount
  useEffect(() => {
    api
      .getMyOrders()
      .then((res) => setOrders(res.orders || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>My Orders</h1>
          </div>
          <Link to="/customer" className="btn btn-outline btn-sm">
            <ArrowLeft size={14} />
            Back to Search
          </Link>
        </div>
      </section>

      <div className="container">
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="card">Loading your orders...</div>
        ) : orders.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
            <ShoppingBag size={36} color="#94a3b8" style={{ marginBottom: '10px' }} />
            <h3>No Orders Yet</h3>
            <p style={{ color: 'var(--muted)', fontSize: '14px', margin: '6px 0 14px' }}>
              Search medicines and add pharmacy offers to your cart to place an order.
            </p>
            <Link to="/customer" className="btn btn-teal btn-sm">
              Browse Medicines
            </Link>
          </div>
        ) : (
          orders.map((order) => (
            <div key={order.orderId} className="card">
              <div className="card-header">
                <div className="flex-row">
                  <Package size={20} color="#0b3b66" />
                  <div>
                    <h3 style={{ margin: 0 }}>Order #{order.orderId}</h3>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      Placed on {String(order.createdAt).slice(0, 10)}
                    </div>
                  </div>
                </div>
                <div className="flex-row">
                  <span className="pill pill-emerald">
                    <CheckCircle2 size={12} />
                    {order.orderState} • {order.deliveryStage || 'UNASSIGNED'}
                  </span>
                  <span className="pill pill-navy">
                    Delivery: Tk {Number(order.deliveryCharge ?? 60).toFixed(2)}
                  </span>
                  <span className="pill">
                    Platform Fee: Tk {Number(order.platformFee ?? 15).toFixed(2)}
                  </span>
                  <strong style={{ fontSize: '18px', color: 'var(--navy)' }}>
                    Tk {order.totalAmount.toFixed(2)}
                  </strong>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Medicine</th>
                      <th>Pharmacy</th>
                      <th>Batch</th>
                      <th>Progress</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.itemId}>
                        <td>
                          <strong>{item.brandName}</strong>
                          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                            {item.genericName} • {item.dosageStrength}
                          </div>
                        </td>
                        <td>
                          <span className="flex-row" style={{ gap: '5px' }}>
                            <Building2 size={13} color="#0e8a7d" />
                            {item.pharmacyName}
                          </span>
                        </td>
                        <td>
                          <code>{item.batchAllocated}</code>
                        </td>
                        <td>
                          <span
                            className={`pill ${
                              item.statusCode === 'DELIVERED'
                                ? 'pill-emerald'
                                : item.statusCode === 'COLLECTED' || item.statusCode === 'READY_FOR_PICKUP'
                                ? 'pill-teal'
                                : 'pill-amber'
                            }`}
                          >
                            {item.statusCode || 'PENDING'}
                          </span>
                          {item.specializedSurcharge > 0 && (
                            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                              +Tk {item.specializedSurcharge.toFixed(2)} handling
                            </div>
                          )}
                        </td>
                        <td>{item.quantity}</td>
                        <td>Tk {item.unitPrice.toFixed(2)}</td>
                        <td>
                          <strong>Tk {(item.unitPrice * item.quantity).toFixed(2)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
