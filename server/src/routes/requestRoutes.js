import { Router } from 'express';
import {
  createBorrowRequest,
  getMyActivity,
  updateBorrowRequestStatus,
} from '../controllers/requestController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/mine', getMyActivity);
router.post('/', createBorrowRequest);
router.patch('/:id/status', updateBorrowRequestStatus);

export default router;
