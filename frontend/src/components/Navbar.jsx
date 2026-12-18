import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Info,
  Building2,
  UserCog,
  LogIn,
  UserPlus,
  LogOut,
  ShoppingBag,
  Package,
  Bell,
  Bike,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../services/api';
import { PharmacyCrossLogo } from './PharmacyArt';

// Sticky top navigation bar displaying the brand link, role-specific porta...
export default function Navbar() {
  const { user, logout } = useAuth();
  const { totalCount } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [unreadUpdates, setUnreadUpdates] = useState(0);

  useEffect(() => {
    if (!user || (user.role !== 'CUSTOMER' && user.role !== 'VENDOR')) {
      setUnreadUpdates(0);
      return;
    }
    api
      .getMyUpdates()
      .then((res) => setUnreadUpdates(Number(res.unreadCount || 0)))
      .catch(() => {});
  }, [user, pathname]);

  // Signs out the current user and returns them to the login screen.
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Scrolls smoothly back to the top header when switching portals or auth p...
  const scrollToHeader = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Navigates to the home view and scrolls smoothly back to the top header.
  const handleGoHome = () => {
    navigate('/customer');
    scrollToHeader();
  };

  // Navigates to the customer catalog page and smoothly scrolls to the searc...
  const handleBrowseMedicines = () => {
    navigate('/customer');
    setTimeout(() => {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }, 90);
  };

  // Smoothly scrolls down to the About MediTrack section in the footer.
  const handleScrollAbout = () => {
    document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="navbar-wrap">
        <div className="container navbar">
          <Link to="/customer" className="brand" onClick={handleGoHome}>
            <div className="brand-icon">
              <PharmacyCrossLogo />
            </div>
            <div>
              <div className="brand-title">MediTrack</div>
              <div className="brand-sub">e-Pharmacy</div>
            </div>
          </Link>

          <nav className="nav-links">
            {user?.role !== 'RIDER' && (
              <>
                <button
                  type="button"
                  className="nav-link nav-link-blue"
                  onClick={handleBrowseMedicines}
                >
                  <Search size={15} />
                  Browse Medicines
                </button>

                <button
                  type="button"
                  className="nav-link nav-link-blue"
                  onClick={handleScrollAbout}
                >
                  <Info size={15} />
                  About MediTrack
                </button>
              </>
            )}

            {user?.role === 'CUSTOMER' && (
              <>
                <NavLink
                  to="/orders"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <Package size={15} />
                  My Orders
                </NavLink>
                <NavLink
                  to="/profile"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <User size={15} />
                  My Profile
                </NavLink>
              </>
            )}

            {user?.role === 'VENDOR' && (
              <NavLink
                to="/vendor"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Building2 size={15} />
                Vendor Inventory
              </NavLink>
            )}

            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <UserCog size={15} />
                Admin Governance
              </NavLink>
            )}

            {user?.role === 'RIDER' && (
              <NavLink
                to="/rider"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Bike size={15} />
                Rider Portal
              </NavLink>
            )}

            {user && (user.role === 'CUSTOMER' || user.role === 'VENDOR') && (
              <NavLink
                to="/updates"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Bell size={15} />
                Recent Updates
                {unreadUpdates > 0 && (
                  <span className="cart-count-badge" style={{ marginLeft: '2px' }}>
                    {unreadUpdates}
                  </span>
                )}
              </NavLink>
            )}

            {(!user || user.role === 'CUSTOMER') && (
              <Link to="/cart" className="cart-pill-btn" style={{ textDecoration: 'none' }}>
                <ShoppingBag size={15} />
                Cart
                <span className="cart-count-badge">{totalCount}</span>
              </Link>
            )}

            {!user ? (
              <>
                <NavLink
                  to="/login"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onClick={scrollToHeader}
                >
                  <LogIn size={15} />
                  Sign In
                </NavLink>
                <Link to="/register" className="btn btn-teal btn-sm" onClick={scrollToHeader}>
                  <UserPlus size={15} />
                  Register
                </Link>
              </>
            ) : (
              <>
                <div className="user-chip">
                  <span className={`role-badge ${user.role}`}>{user.role}</span>
                  <span>@{user.username || user.email}</span>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                  <LogOut size={14} />
                  Logout
                </button>
              </>
            )}
          </nav>
        </div>
      </header>
  );
}
