import { Router } from 'express';
import { addItem, clearCart, getCart, removeItem, updateQuantity } from '../controllers/cartController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(authMiddleware);
router.get('/', getCart);
router.post('/items', addItem);
router.patch('/items/:id', updateQuantity);
router.delete('/items/:id', removeItem);
router.delete('/clear', clearCart);
export default router;
