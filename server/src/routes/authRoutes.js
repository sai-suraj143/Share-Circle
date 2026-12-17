import { Router } from 'express';
import {
  getDemoAccounts,
  getMe,
  login,
  register,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, getMe);
router.get('/demo-accounts', getDemoAccounts);

export default router;
