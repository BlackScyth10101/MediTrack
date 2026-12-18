import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Save, User, Lock, Eye, EyeOff } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const toTenDigits = (val) => String(val || '').replace(/\D/g, '').slice(-10);

// Customer profile page for viewing account info and editing name, address, and password
export default function CustomerProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(toTenDigits(user?.phone));
  const [deliveryAddress, setDeliveryAddress] = useState(user?.deliveryAddress || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    refreshUser()
      .then((u) => {
        if (u) {
          setFullName(u.fullName || '');
          setPhone(toTenDigits(u.phone));
          setDeliveryAddress(u.deliveryAddress || '');
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!/^[A-Za-z]+(?:\s+[A-Za-z]+)*$/.test(fullName.trim()) || fullName.trim().length < 2) {
      setError('Invalid full name: only alphabets are allowed.');
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setError('Phone number must be exactly 10 digits after +880.');
      return;
    }
    if (/^(\d)\1{9}$/.test(phone)) {
      setError('Phone number digits cannot all be the same.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProfile({
        fullName: fullName.trim(),
        phone: `+880${phone}`,
        deliveryAddress,
        currentPassword: newPassword ? currentPassword : '',
        newPassword,
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setSuccess(res.message || 'Profile updated.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="page-header-banner">
        <div className="container card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0 }}>My Profile</h1>
          </div>
          <Link to="/customer" className="btn btn-outline btn-sm">
            <ArrowLeft size={14} />
            Back to Catalog
          </Link>
        </div>
      </section>

      <div className="container" style={{ maxWidth: '760px', display: 'grid', gap: '18px' }}>
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={18} color="#0e8a7d" />
              Account Information
            </h3>
          </div>

          <div className="form-grid" style={{ marginBottom: '12px' }}>
            <div className="form-group">
              <label>Email</label>
              <input
                type="text"
                disabled
                value={user?.email || ''}
                style={{ background: '#f8fafc', color: 'var(--muted)', cursor: 'default', pointerEvents: 'none' }}
              />
            </div>
            <div className="form-group">
              <label>Username</label>
              <input
                type="text"
                disabled
                value={user?.username ? `@${user.username}` : ''}
                style={{ background: '#f8fafc', color: 'var(--muted)', cursor: 'default', pointerEvents: 'none' }}
              />
            </div>
          </div>

          <form onSubmit={handleSave} style={{ display: 'grid', gap: '12px' }}>
            <div className="form-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="profile-fullname">Full Name</label>
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                {fullName && !/^[A-Za-z ]+$/.test(fullName) && (
                  <small style={{ color: '#dc2626', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    Invalid: only alphabets allowed
                  </small>
                )}
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="profile-phone">Phone Number</label>
                <input
                  id="profile-phone"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={14}
                  pattern="\+880\d{10}"
                  value={`+880${phone}`}
                  onChange={(e) => setPhone(e.target.value.replace(/^\+?880/, '').replace(/\D/g, '').slice(0, 10))}
                  placeholder="+8801711100001"
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="profile-address">Delivery Address</label>
              <textarea
                id="profile-address"
                rows={3}
                required
                minLength={5}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '14px', marginTop: '4px' }}>
              <h4 style={{ margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--navy)' }}>
                <Lock size={15} color="#0e8a7d" />
                Change Password (Optional)
              </h4>
              <div className="form-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="profile-current-pass">Current Password</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="profile-current-pass"
                      type={showCurrentPassword ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Required only if changing password"
                      style={{ paddingRight: '38px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((v) => !v)}
                      aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                      style={{ position: 'absolute', right: '10px', background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', color: '#5b7088' }}
                    >
                      {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="profile-new-pass">New Password</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="profile-new-pass"
                      type={showNewPassword ? 'text' : 'password'}
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      style={{ paddingRight: '38px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      style={{ position: 'absolute', right: '10px', background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', color: '#5b7088' }}
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <button type="submit" className="btn btn-teal" disabled={saving}>
                <Save size={15} />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
