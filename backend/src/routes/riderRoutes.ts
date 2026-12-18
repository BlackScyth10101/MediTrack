import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware';
import {
  claimOrderForDelivery,
  collectSubOrder,
  deliverWholeOrder,
  getRiderDashboardHandler,
} from '../controllers/riderController';

const router = Router();

router.use(authenticate, authorizeRoles('RIDER'));

router.get('/dashboard', getRiderDashboardHandler);
router.patch('/orders/:orderId/claim', claimOrderForDelivery);
router.patch('/suborders/:subOrderId/collect', collectSubOrder);
router.patch('/orders/:orderId/deliver', deliverWholeOrder);

export default router;
