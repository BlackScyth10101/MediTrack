import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthHealthcareIllustration } from '../components/PharmacyArt';

// Registration page collecting username, email, password, and dynamic role...
export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('CUSTOMER');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [pharmacyName, setPharmacyName] = useState('');
  const [tradeLicenseNo, setTradeLicenseNo] = useState('');
  const [offerDiscount, setOfferDiscount] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(1);
  const [contractAccepted, setContractAccepted] = useState(false);
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState('Motorcycle');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Submits registration payload to POST /api/auth/register and redirects by...
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    if (!/^[^\s@]+@(gmail\.com|outlook\.com|meditrack\.bd)$/i.test(email.trim())) {
      setError('Email must end with @gmail.com, @outlook.com, or @meditrack.bd.');
      setSubmitting(false);
      return;
    }
    if ((role === 'CUSTOMER' || role === 'RIDER') && !/^[A-Za-z]+(?:\s+[A-Za-z]+)*$/.test(fullName.trim())) {
      setError('Invalid full name: only alphabets are allowed.');
      setSubmitting(false);
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setError('Phone number must be exactly 10 digits after +880.');
      setSubmitting(false);
      return;
    }
    if (/^(\d)\1{9}$/.test(phone)) {
      setError('Phone number digits cannot all be the same.');
      setSubmitting(false);
      return;
    }
    if (role === 'VENDOR' && !contractAccepted) {
      setError('You must agree to the 3% Vendor-Admin Commission Contract to register as a Vendor.');
      setSubmitting(false);
      return;
    }

    try {
      const user = await register({
        role,
        email,
        password,
        fullName,
        deliveryAddress,
        pharmacyName,
        tradeLicenseNo,
        discountPercent: role === 'VENDOR' && offerDiscount ? Number(discountPercent) : 0,
        contractAccepted: role === 'VENDOR' ? contractAccepted : undefined,
        phone: `+880${phone}`,
        vehicleType,
        username,
      });

      if (user.role === 'VENDOR') navigate('/vendor');
      else if (user.role === 'RIDER') navigate('/rider');
      else navigate('/customer');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-shell">
        <div className="auth-visual-panel">
          <div>
            <div className="hero-tag">
              <ShieldCheck size={14} color="#5eead4" />
              MediTrack Account Onboarding
            </div>
            <h2 style={{ fontSize: '28px', marginBottom: '10px' }}>
              Join the Verified Pharmacy Network
            </h2>
            <p style={{ color: '#dbeafe', fontSize: '14.5px' }}>
              Register as a Customer to compare offers across licensed pharmacies, or onboard your
              neighborhood pharmacy after trade-license verification.
            </p>
            <AuthHealthcareIllustration />
          </div>
        </div>

        <div className="auth-form-card">
          <h2 style={{ marginBottom: '18px' }}>Create MediTrack Account</h2>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="reg-role">Account Role</label>
              <select id="reg-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="CUSTOMER">Customer</option>
                <option value="VENDOR">Vendor</option>
                <option value="RIDER">Rider</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="reg-username">Username</label>
              <input
                id="reg-username"
                type="text"
                required
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9_.-]{3,30}"
                title="3-30 characters: letters, numbers, dots, underscores, or hyphens"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., hasin_inan"
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="reg-email">Email</label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  pattern="^[^@\s]+@(gmail\.com|outlook\.com|meditrack\.bd)$"
                  title="Email must end with @gmail.com, @outlook.com, or @meditrack.bd"
                />
              </div>

              <div className="form-group">
                <label htmlFor="reg-password">Password</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    style={{ paddingRight: '38px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{ position: 'absolute', right: '10px', background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', color: '#5b7088' }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            {role === 'CUSTOMER' && (
              <>
                <div className="form-group">
                  <label htmlFor="reg-fullname">Full Name</label>
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Anas Ibne Majbha"
                  />
                  {fullName && !/^[A-Za-z ]+$/.test(fullName) && (
                    <small style={{ color: '#dc2626', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                      Invalid: only alphabets allowed
                    </small>
                  )}
                </div>
                <div className="form-group">
                  <label htmlFor="reg-customer-phone">Phone Number</label>
                  <input
                    id="reg-customer-phone"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={14}
                    pattern="\+880\d{10}"
                    value={`+880${phone}`}
                    onChange={(e) => setPhone(e.target.value.replace(/^\+?880/, '').replace(/\D/g, '').slice(0, 10))}
                    placeholder="+8801711000111"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-address">Delivery Address</label>
                  <textarea
                    id="reg-address"
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House, Road, Area, Dhaka"
                  />
                </div>
              </>
            )}

            {role === 'RIDER' && (
              <>
                <div className="form-group">
                  <label htmlFor="reg-rider-fullname">Full Name</label>
                  <input
                    id="reg-rider-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Karim Ahmed"
                  />
                  {fullName && !/^[A-Za-z ]+$/.test(fullName) && (
                    <small style={{ color: '#dc2626', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                      Invalid: only alphabets allowed
                    </small>
                  )}
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="reg-rider-phone">Phone Number</label>
                    <input
                      id="reg-rider-phone"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={14}
                      pattern="\+880\d{10}"
                      value={`+880${phone}`}
                      onChange={(e) => setPhone(e.target.value.replace(/^\+?880/, '').replace(/\D/g, '').slice(0, 10))}
                      placeholder="+8801711000999"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="reg-rider-vehicle">Vehicle Type</label>
                    <select
                      id="reg-rider-vehicle"
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                    >
                      <option value="Motorcycle">Motorcycle</option>
                      <option value="Bicycle">Bicycle</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {role === 'VENDOR' && (
              <>
                <div className="form-group">
                  <label htmlFor="reg-pharmacy">Pharmacy Name</label>
                  <input
                    id="reg-pharmacy"
                    type="text"
                    required
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="e.g., Uttara Health Pharmacy"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-license">DGDA Trade License No.</label>
                  <input
                    id="reg-license"
                    type="text"
                    required
                    value={tradeLicenseNo}
                    onChange={(e) => setTradeLicenseNo(e.target.value)}
                    placeholder="e.g., DGDA-DHK-2026-099"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-vendor-phone">Pharmacy Phone Number</label>
                  <input
                    id="reg-vendor-phone"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={14}
                    pattern="\+880\d{10}"
                    value={`+880${phone}`}
                    onChange={(e) => setPhone(e.target.value.replace(/^\+?880/, '').replace(/\D/g, '').slice(0, 10))}
                    placeholder="+8801711200001"
                  />
                </div>
                <div className="form-group" style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid var(--border)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: offerDiscount ? '8px' : 0 }}>
                    <input
                      type="checkbox"
                      checked={offerDiscount}
                      onChange={(e) => setOfferDiscount(e.target.checked)}
                    />
                    <span>Offer store discount on Admin fixed prices (1% – 5%)</span>
                  </label>
                  {offerDiscount && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label htmlFor="reg-discount" style={{ margin: 0, fontSize: '13px', color: 'var(--muted)' }}>
                        Discount Percentage:
                      </label>
                      <select
                        id="reg-discount"
                        value={discountPercent}
                        onChange={(e) => setDiscountPercent(Number(e.target.value))}
                        style={{ width: 'auto', minWidth: '110px' }}
                      >
                        {[1, 2, 3, 4, 5].map((pct) => (
                          <option key={pct} value={pct}>
                            {pct}% OFF
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="form-group" style={{ padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fcd34d' }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', marginBottom: 0, fontSize: '13px', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      required
                      checked={contractAccepted}
                      onChange={(e) => setContractAccepted(e.target.checked)}
                      style={{ marginTop: '3px' }}
                    />
                    <span>
                      I agree to the <strong>Vendor-Admin Commission Contract</strong>: 3% of my store&apos;s total product sales goes to the Admin. *
                    </span>
                  </label>
                </div>
              </>
            )}

            <button
              type="submit"
              className="btn btn-teal"
              style={{ width: '100%', padding: '12px' }}
              disabled={submitting}
            >
              <UserPlus size={16} />
              {submitting ? 'Creating account...' : 'Register Account'}
            </button>
          </form>

          <p style={{ marginTop: '18px', fontSize: '13.5px', color: 'var(--muted)' }}>
            Already registered?{' '}
            <Link to="/login" style={{ color: 'var(--teal)', fontWeight: 700 }}>
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
