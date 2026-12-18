import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, User, LogIn, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthHealthcareIllustration } from '../components/PharmacyArt';

// Sign-in page accepting either Email or Username along with password, red...
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Routes authenticated users to Admin, Vendor, or Customer view based on R...
  const redirectByRole = (role) => {
    if (role === 'ADMIN') navigate('/admin');
    else if (role === 'VENDOR') navigate('/vendor');
    else if (role === 'RIDER') navigate('/rider');
    else navigate('/customer');
  };

  // Submits login credentials to AuthContext and handles redirect or error s...
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      redirectByRole(user.role);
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
              Secure Pharmacy Access
            </div>
            <h2 style={{ fontSize: '28px', marginBottom: '10px' }}>
              Trusted Multi-Vendor Pharmacy Portal
            </h2>
            <p style={{ color: '#dbeafe', fontSize: '14.5px' }}>
              Dedicated portals for Patients, Licensed Community Pharmacies, and Platform
              Regulators to ensure medicine safety and price transparency.
            </p>
            <AuthHealthcareIllustration />
          </div>
        </div>

        <div className="auth-form-card">
          <h2 style={{ marginBottom: '18px' }}>Sign In to MediTrack</h2>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="login-identifier">Email or Username</label>
              <div className="search-input-wrap">
                <User size={16} color="#5b7088" />
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@meditrack.bd or username"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <div className="search-input-wrap">
                <Lock size={16} color="#5b7088" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', color: '#5b7088' }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-teal"
              style={{ width: '100%', padding: '12px' }}
              disabled={submitting}
            >
              <LogIn size={16} />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p style={{ marginTop: '18px', fontSize: '13.5px', color: 'var(--muted)' }}>
            New to MediTrack?{' '}
            <Link to="/register" style={{ color: 'var(--teal)', fontWeight: 700 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
