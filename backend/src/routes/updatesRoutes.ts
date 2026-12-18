import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware';
import {
  getMyRecentUpdates,
  markUpdateAsRead,
  updateMySubscription,
} from '../controllers/updatesController';

const router = Router();

router.use(authenticate);

router.get('/my', getMyRecentUpdates);
router.patch('/subscription', updateMySubscription);
router.patch('/:updateId/read', markUpdateAsRead);

export default router;
