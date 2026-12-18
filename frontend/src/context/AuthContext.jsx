import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

// Provides authentication state (current user, loading status) and session...
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On initial mount, hydrate the user session from the stored JWT if one exists
  useEffect(() => {
    const token = localStorage.getItem('meditrack_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .getMe()
      .then((res) => setUser(res.user))
      .catch(() => {
        localStorage.removeItem('meditrack_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // Authenticates with email or username + password and persists the returne...
  const login = async (identifier, password) => {
    const res = await api.login({ identifier, password });
    localStorage.setItem('meditrack_token', res.token);
    setUser(res.user);
    return res.user;
  };

  // Registers a new Customer, Vendor, or Rider account and stores the session JWT.
  const register = async (payload) => {
    const res = await api.register(payload);
    localStorage.setItem('meditrack_token', res.token);
    setUser(res.user);
    return res.user;
  };

  // Clears the stored JWT and resets the active user session.
  const logout = () => {
    localStorage.removeItem('meditrack_token');
    setUser(null);
  };

  // Re-fetches the user profile from /api/auth/me (e
  const refreshUser = async () => {
    const token = localStorage.getItem('meditrack_token');
    if (!token) return null;
    const res = await api.getMe();
    setUser(res.user);
    return res.user;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook to access auth state and actions inside AuthProvider.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
