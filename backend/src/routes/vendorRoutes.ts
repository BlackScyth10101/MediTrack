import { Router } from 'express';
import {
  authenticate,
  authorizeRoles,
  requireApprovedVendor,
} from '../middleware/authMiddleware';
import {
  addVendorInventory,
  deleteVendorInventory,
  getVendorDashboardHandler,
  getVendorInventory,
  getVendorOrders,
  listMasterMedicinesForVendor,
  requestDiscountChange,
  updateVendorInventory,
  updateVendorSubOrderStatus,
} from '../controllers/vendorController';

const router = Router();

// Vendor routes
router.use(authenticate, authorizeRoles('VENDOR'), requireApprovedVendor);

// Vendor endpoints
router.get('/dashboard', getVendorDashboardHandler);
router.get('/medicines', listMasterMedicinesForVendor);
router.get('/inventory', getVendorInventory);
router.post('/inventory', addVendorInventory);
router.put('/inventory/:inventoryId', updateVendorInventory);
router.delete('/inventory/:inventoryId', deleteVendorInventory);
router.get('/orders', getVendorOrders);
router.patch('/orders/:subOrderId/status', updateVendorSubOrderStatus);
router.post('/discount-request', requestDiscountChange);

export default router;
