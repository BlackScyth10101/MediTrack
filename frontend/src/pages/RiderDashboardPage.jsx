import React, { useEffect, useState } from 'react';
import { Bike, Building2, CheckCircle2, MapPin, Package, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

// Rider Portal for claiming multi-vendor Master Orders, collecting each ph...
export default function RiderDashboardPage() {
  const { user } = useAuth();
  const [availableOrders, setAvailableOrders] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [stats, setStats] = useState({
    availableCount: 0,
    activeCount: 0,
    completedCount: 0,
    totalEarnings: 0,
    pendingEarnings: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadDashboard = async () => {
    setError('');
    try {
      const res = await api.getRiderDashboard();
      setAvailableOrders(res.availableOrders || []);
      setMyOrders(res.myOrders || []);
      setStats(
        res.stats || {
          availableCount: 0,
          activeCount: 0,
          completedCount: 0,
          totalEarnings: 0,
          pendingEarnings: 0,
        }
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleClaimOrder = async (orderId) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.claimRiderOrder(orderId);
      setSuccess(res.message);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCollectStop = async (subOrderId) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.collectRiderSubOrder(subOrderId);
      setSuccess(res.message);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeliverWholeOrder = async (orderId) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.deliverRiderOrder(orderId);
      setSuccess(res.message);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>Rider Delivery Portal</h1>
            <p style={{ color: '#cbd5e1', fontSize: '13.5px', marginTop: '4px' }}>
              {user?.fullName || user?.username} • {user?.vehicleType || 'Motorcycle'} • {user?.phone || ''}
            </p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadDashboard}>
            <RefreshCw size={14} />
            Refresh Jobs
          </button>
        </div>
      </section>

      <div className="container" style={{ display: 'grid', gap: '20px' }}>
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {/* Summary Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
          <div className="card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 700 }}>AVAILABLE JOBS</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--navy)' }}>{stats.availableCount}</div>
          </div>
          <div className="card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 700 }}>ACTIVE DELIVERIES</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#0e8a7d' }}>{stats.activeCount}</div>
          </div>
          <div className="card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 700 }}>COMPLETED</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#059669' }}>{stats.completedCount}</div>
          </div>
          <div className="card" style={{ padding: '16px', background: '#f0fdfa', border: '1px solid #99f6e4' }}>
            <div style={{ fontSize: '12px', color: '#0f766e', fontWeight: 700 }}>EARNINGS RECEIVED</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--navy)' }}>
              Tk {Number(stats.totalEarnings || 0).toFixed(2)}
            </div>
            {Number(stats.pendingEarnings || 0) > 0 && (
              <div style={{ fontSize: '11.5px', color: '#0e8a7d', fontWeight: 600 }}>
                +Tk {Number(stats.pendingEarnings).toFixed(2)} pending delivery
              </div>
            )}
          </div>
        </div>

        {/* Available Multi-Pharmacy Jobs */}
        <div className="card" style={{ display: 'grid', gap: '14px' }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h3 style={{ margin: 0 }}>Available Multi-Pharmacy Orders ({availableOrders.length})</h3>
          </div>

          {loading ? (
            <p style={{ color: 'var(--muted)' }}>Loading delivery jobs...</p>
          ) : availableOrders.length === 0 ? null : (
            availableOrders.map((order) => (
              <div
                key={order.orderId}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'grid',
                  gap: '10px',
                  background: '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <strong style={{ fontSize: '16px', color: 'var(--navy)' }}>
                      Order #{order.orderId} — {order.customerName}
                    </strong>
                    <div style={{ fontSize: '12.5px', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                      <MapPin size={13} color="#0e8a7d" />
                      Drop-off: {order.deliveryAddress}{order.customerPhone ? ` • ${order.customerPhone}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="pill pill-emerald">
                      Rider Fee: Tk {Number(order.deliveryCharge ?? 60).toFixed(2)}
                    </span>
                    <strong>Tk {order.totalAmount.toFixed(2)}</strong>
                    <button
                      type="button"
                      className="btn btn-teal btn-sm"
                      onClick={() => handleClaimOrder(order.orderId)}
                    >
                      Accept Delivery
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {order.subOrders.map((so) => (
                    <span key={so.subOrderId} className="pill pill-navy">
                      <Building2 size={12} /> {so.pharmacyName} ({so.statusCode})
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* My Active & Completed Deliveries */}
        <div className="card" style={{ display: 'grid', gap: '16px' }}>
          <h3 style={{ margin: 0 }}>My Assigned Deliveries ({myOrders.length})</h3>

          {myOrders.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '14px', margin: 0 }}>
              You haven&apos;t claimed any orders yet. Accept one from Available Multi-Pharmacy Orders above.
            </p>
          ) : (
            myOrders.map((order) => (
              <div
                key={order.orderId}
                style={{
                  border: '1.5px solid var(--border)',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'grid',
                  gap: '12px',
                  background: order.deliveryStage === 'DELIVERED' ? '#f8fafc' : '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Package size={18} color="#0b3b66" />
                      <strong style={{ fontSize: '17px', color: 'var(--navy)' }}>
                        Order #{order.orderId} — {order.customerName}
                      </strong>
                      <span
                        className={`pill ${
                          order.deliveryStage === 'DELIVERED'
                            ? 'pill-emerald'
                            : order.deliveryStage === 'OUT_FOR_DELIVERY'
                            ? 'pill-teal'
                            : 'pill-amber'
                        }`}
                      >
                        {order.deliveryStage}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--muted)', marginTop: '4px' }}>
                      <MapPin size={13} color="#0e8a7d" style={{ verticalAlign: 'middle' }} />{' '}
                      Deliver to: <strong>{order.deliveryAddress}</strong>{order.customerPhone ? ` • ${order.customerPhone}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong style={{ fontSize: '18px', color: 'var(--navy)' }}>
                      Tk {order.totalAmount.toFixed(2)}
                    </strong>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: order.deliveryStage === 'DELIVERED' ? '#059669' : '#0e8a7d' }}>
                      {order.deliveryStage === 'DELIVERED'
                        ? `Received: Tk ${Number(order.deliveryCharge ?? 60).toFixed(2)}`
                        : `Rider Fee: Tk ${Number(order.deliveryCharge ?? 60).toFixed(2)}`}
                    </div>
                  </div>
                </div>

                {/* Pickup Stops Checklist */}
                <div style={{ display: 'grid', gap: '8px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase' }}>
                    Pharmacy Pickup Stops ({order.subOrders.length})
                  </div>
                  {order.subOrders.map((so) => (
                    <div
                      key={so.subOrderId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: '#f8fafc',
                        border: '1px solid var(--border)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '14px', color: 'var(--navy)' }}>
                          <Building2 size={13} color="#0e8a7d" style={{ verticalAlign: 'middle' }} />{' '}
                          {so.pharmacyName}
                        </strong>
                        <div style={{ fontSize: '12.5px', color: 'var(--muted)', marginTop: '2px' }}>
                          {so.items.map((it) => `${it.brandName} × ${it.quantity} (${it.batchAllocated})`).join(', ')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          className={`pill ${
                            so.statusCode === 'DELIVERED'
                              ? 'pill-emerald'
                              : so.statusCode === 'COLLECTED'
                              ? 'pill-teal'
                              : 'pill-amber'
                          }`}
                        >
                          {so.statusCode}
                        </span>
                        {so.statusCode === 'READY_FOR_PICKUP' && (
                          <button
                            type="button"
                            className="btn btn-teal btn-sm"
                            onClick={() => handleCollectStop(so.subOrderId)}
                          >
                            Mark Collected
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {order.deliveryStage !== 'DELIVERED' && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-teal"
                      disabled={!order.allCollected}
                      onClick={() => handleDeliverWholeOrder(order.orderId)}
                      title={
                        order.allCollected
                          ? 'Deliver combined order to customer'
                          : 'Collect all pharmacy stops first'
                      }
                    >
                      <CheckCircle2 size={16} />
                      Deliver Whole Order
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
