import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bell, BellOff, CheckCircle2, Pill } from 'lucide-react';
import { api } from '../services/api';

// Recent Updates feed displaying Admin new-medicine announcements delivere...
export default function RecentUpdatesPage() {
  const [updates, setUpdates] = useState([]);
  const [isSubscribed, setIsSubscribed] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [togglingSub, setTogglingSub] = useState(false);
  const [error, setError] = useState('');

  const loadUpdates = async () => {
    setError('');
    try {
      const res = await api.getMyUpdates();
      setUpdates(res.updates || []);
      setIsSubscribed(Boolean(res.isSubscribed));
      setUnreadCount(Number(res.unreadCount || 0));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpdates();
  }, []);

  const handleToggleSubscription = async () => {
    setTogglingSub(true);
    setError('');
    try {
      const res = await api.setUpdatesSubscription(!isSubscribed);
      setIsSubscribed(Boolean(res.isSubscribed));
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingSub(false);
    }
  };

  const handleMarkRead = async (updateId) => {
    try {
      await api.markUpdateRead(updateId);
      await loadUpdates();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>Recent Updates</h1>
          </div>
          <Link to="/customer" className="btn btn-outline btn-sm">
            <ArrowLeft size={14} />
            Back to Catalog
          </Link>
        </div>
      </section>

      <div className="container" style={{ display: 'grid', gap: '18px' }}>
        {error && <div className="alert alert-error">{error}</div>}

        {/* Subscription Toggle Card */}
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isSubscribed ? (
              <Bell size={20} color="#0e8a7d" />
            ) : (
              <BellOff size={20} color="#64748b" />
            )}
            <div>
              <strong style={{ color: 'var(--navy)' }}>
                {isSubscribed
                  ? 'Subscribed to New Medicine Announcements'
                  : 'Unsubscribed from New Medicine Announcements'}
              </strong>
            </div>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${isSubscribed ? 'btn-outline' : 'btn-teal'}`}
            disabled={togglingSub}
            onClick={handleToggleSubscription}
          >
            {isSubscribed ? 'Unsubscribe' : 'Subscribe Again'}
          </button>
        </div>

        {/* Feed List */}
        {loading ? (
          <div className="card">Loading recent updates...</div>
        ) : updates.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
            <Bell size={34} color="#94a3b8" style={{ marginBottom: '10px' }} />
            <h3 style={{ margin: 0 }}>No Announcements Yet</h3>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {updates.map((u) => (
              <div
                key={u.updateId}
                className="card"
                style={{
                  borderLeft: `4px solid ${u.isRead ? '#cbd5e1' : '#0e8a7d'}`,
                  background: u.isRead ? '#ffffff' : '#f0fdfa',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '240px', display: 'grid', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Pill size={16} color="#0e8a7d" />
                    <strong style={{ fontSize: '15.5px', color: 'var(--navy)' }}>{u.title}</strong>
                    {!u.isRead && <span className="pill pill-teal">New</span>}
                  </div>
                  <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.55 }}>
                    {u.message}
                  </p>
                  <div style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                    {String(u.createdAt).slice(0, 10)}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {u.medicineId && (
                    <Link to={`/medicine/${u.medicineId}`} className="btn btn-teal btn-sm">
                      View Medicine
                    </Link>
                  )}
                  {!u.isRead && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleMarkRead(u.updateId)}
                    >
                      <CheckCircle2 size={14} />
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
