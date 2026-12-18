import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware';
import {
  createMedicine,
  deleteMedicine,
  getAdminDashboardHandler,
  getPendingVendors,
  listAllOrders,
  listMedicines,
  reviewVendorDiscount,
  updateMedicine,
  verifyVendor,
} from '../controllers/adminController';

const router = Router();

// Admin routes
router.use(authenticate, authorizeRoles('ADMIN'));

// Vendor endpoints
router.get('/dashboard', getAdminDashboardHandler);

// Pharmacy trade-license verification endpoints
router.get('/vendors/pending', getPendingVendors);
router.patch('/vendors/:vendorId/verify', verifyVendor);
router.patch('/vendors/:vendorId/discount', reviewVendorDiscount);

// Master Drug Catalog CRUD endpoints
router.get('/medicines', listMedicines);
router.post('/medicines', createMedicine);
router.put('/medicines/:medicineId', updateMedicine);
router.delete('/medicines/:medicineId', deleteMedicine);

// Platform-wide customer order overview
router.get('/orders', listAllOrders);

export default router;
