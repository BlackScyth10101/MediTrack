import { Router } from 'express';
import {
  getMedicineDetails,
  searchMedicines,
} from '../controllers/catalogController';

const router = Router();

// Catalog routes
router.get('/search', searchMedicines);
router.get('/:medicineId', getMedicineDetails);

export default router;
