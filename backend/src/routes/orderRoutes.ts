import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware';
import { checkoutOrder, getMyOrders } from '../controllers/orderController';

const router = Router();

// Order routes
router.use(authenticate, authorizeRoles('CUSTOMER'));

router.post('/checkout', checkoutOrder);
router.get('/my', getMyOrders);

export default router;
