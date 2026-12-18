import { Router } from 'express';
import { getMe, login, register, updateCustomerProfile, updateDeliveryAddress } from '../controllers/authController';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware';

const router = Router();

// Auth routes
router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.patch('/address', authenticate, authorizeRoles('CUSTOMER'), updateDeliveryAddress);
router.patch('/profile', authenticate, authorizeRoles('CUSTOMER'), updateCustomerProfile);

export default router;
