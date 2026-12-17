import { Router } from 'express';
import {
  createResource,
  deleteResource,
  getResourceById,
  listResources,
  updateResource,
} from '../controllers/resourceController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', listResources);
router.get('/:id', getResourceById);
router.post('/', requireAuth, createResource);
router.patch('/:id', requireAuth, updateResource);
router.delete('/:id', requireAuth, deleteResource);

export default router;
