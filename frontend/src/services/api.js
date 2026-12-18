const API_BASE = '/api';

// Sends a JSON request to the backend API (proxied via Vite /api) and inje...
async function request(path, options = {}) {
  const token = localStorage.getItem('meditrack_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

// Centralized API client grouped by Auth, Admin, Vendor, Catalog Search, a...
export const api = {
  // Auth
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/auth/me'),
  updateDeliveryAddress: (deliveryAddress) =>
    request('/auth/address', {
      method: 'PATCH',
      body: JSON.stringify({ deliveryAddress }),
    }),
  updateProfile: (payload) =>
    request('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Admin Portal (Facade + CRUD)
  getAdminDashboard: () => request('/admin/dashboard'),
  getPendingVendors: () => request('/admin/vendors/pending'),
  verifyVendor: (vendorId) =>
    request(`/admin/vendors/${vendorId}/verify`, { method: 'PATCH' }),
  reviewVendorDiscount: (vendorId, approve) =>
    request(`/admin/vendors/${vendorId}/discount`, {
      method: 'PATCH',
      body: JSON.stringify({ approve }),
    }),
  getAdminMedicines: () => request('/admin/medicines'),
  createMedicine: (payload) =>
    request('/admin/medicines', { method: 'POST', body: JSON.stringify(payload) }),
  updateMedicine: (medicineId, payload) =>
    request(`/admin/medicines/${medicineId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteMedicine: (medicineId) =>
    request(`/admin/medicines/${medicineId}`, { method: 'DELETE' }),
  getAdminOrders: () => request('/admin/orders'),

  // Vendor Portal (Facade + CRUD + Fulfillment + Alerts)
  getVendorDashboard: () => request('/vendor/dashboard'),
  getVendorMasterMedicines: () => request('/vendor/medicines'),
  getVendorInventory: () => request('/vendor/inventory'),
  addVendorInventory: (payload) =>
    request('/vendor/inventory', { method: 'POST', body: JSON.stringify(payload) }),
  updateVendorInventory: (inventoryId, payload) =>
    request(`/vendor/inventory/${inventoryId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteVendorInventory: (inventoryId) =>
    request(`/vendor/inventory/${inventoryId}`, { method: 'DELETE' }),
  getVendorOrders: () => request('/vendor/orders'),
  updateVendorSubOrderStatus: (subOrderId, statusCode) =>
    request(`/vendor/orders/${subOrderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ statusCode }),
    }),
  requestVendorDiscount: (discountPercent) =>
    request('/vendor/discount-request', {
      method: 'POST',
      body: JSON.stringify({ discountPercent }),
    }),

  // Customer Search, Medicine Detail & Sorting
  searchMedicines: (query, sort) =>
    request(
      `/medicines/search?q=${encodeURIComponent(query || '')}&sort=${encodeURIComponent(
        sort || ''
      )}`
    ),
  getMedicineDetails: (medicineId) => request(`/medicines/${medicineId}`),

  // Customer Checkout (with Decorator delivery tier & editable delivery address)
  checkoutOrder: (
    items,
    { deliveryTier = 'normal', deliveryAddress = '' } = {}
  ) =>
    request('/orders/checkout', {
      method: 'POST',
      body: JSON.stringify({ items, deliveryTier, deliveryAddress }),
    }),
  getMyOrders: () => request('/orders/my'),

  // Recent Updates Feed (Observer Subscriptions & Announcements)
  getMyUpdates: () => request('/updates/my'),
  markUpdateRead: (updateId) =>
    request(`/updates/${updateId}/read`, { method: 'PATCH' }),
  setUpdatesSubscription: (isSubscribed) =>
    request('/updates/subscription', {
      method: 'PATCH',
      body: JSON.stringify({ isSubscribed }),
    }),

  // Rider Portal (Consolidated Multi-Vendor Delivery)
  getRiderDashboard: () => request('/rider/dashboard'),
  claimRiderOrder: (orderId) => request(`/rider/orders/${orderId}/claim`, { method: 'PATCH' }),
  collectRiderSubOrder: (subOrderId) =>
    request(`/rider/suborders/${subOrderId}/collect`, { method: 'PATCH' }),
  deliverRiderOrder: (orderId) =>
    request(`/rider/orders/${orderId}/deliver`, { method: 'PATCH' }),
};
