import { Router } from 'express';
import { addWishlist, getWishlist, removeWishlist } from '../controllers/wishlistController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(authMiddleware);
router.get('/', getWishlist);
router.post('/', addWishlist);
router.delete('/:id', removeWishlist);
export default router;
