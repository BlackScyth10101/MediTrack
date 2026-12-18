import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CustomerSearchPage from './pages/CustomerSearchPage';
import MedicineDetailPage from './pages/MedicineDetailPage';
import CartPage from './pages/CartPage';
import OrdersPage from './pages/OrdersPage';
import CustomerProfilePage from './pages/CustomerProfilePage';
import RecentUpdatesPage from './pages/RecentUpdatesPage';
import VendorInventoryPage from './pages/VendorInventoryPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import RiderDashboardPage from './pages/RiderDashboardPage';

// Automatically resets scroll position to the top header when navigating b...
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

// Root application component wrapping AuthProvider, CartProvider, global s...
export default function App() {
  // Incremented after checkout so CustomerSearchPage re-queries updated stock quantities
  const [refreshSignal, setRefreshSignal] = useState(0);

  return (
    <AuthProvider>
      <CartProvider>
        <ScrollToTop />
        <div className="app-shell">
          <Navbar />
          <main className="app-main">
            <Routes>
              <Route path="/" element={<Navigate to="/customer" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/customer"
                element={<CustomerSearchPage refreshSignal={refreshSignal} />}
              />
              <Route
                path="/medicine/:medicineId"
                element={<MedicineDetailPage />}
              />
              <Route
                path="/cart"
                element={<CartPage onOrderSuccess={() => setRefreshSignal((n) => n + 1)} />}
              />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute allowedRoles={['CUSTOMER']}>
                    <OrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute allowedRoles={['CUSTOMER']}>
                    <CustomerProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/updates"
                element={
                  <ProtectedRoute allowedRoles={['CUSTOMER', 'VENDOR', 'ADMIN', 'RIDER']}>
                    <RecentUpdatesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/vendor"
                element={
                  <ProtectedRoute allowedRoles={['VENDOR']}>
                    <VendorInventoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider"
                element={
                  <ProtectedRoute allowedRoles={['RIDER']}>
                    <RiderDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/customer" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
