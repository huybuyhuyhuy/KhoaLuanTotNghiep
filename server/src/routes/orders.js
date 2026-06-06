import { Router } from 'express';
import { adminMiddleware, authMiddleware } from '../middlewares/authMiddleware.js';
import { cancelOrder, checkout, getCheckoutSummary, getOrderDetail, getOrderStats, getOrders, updateOrderStatus } from '../controllers/orderController.js';

const router = Router();
router.use(authMiddleware);
router.get('/stats', adminMiddleware, getOrderStats);
router.get('/checkout-summary', getCheckoutSummary);
router.get('/', getOrders);
router.get('/me', getOrders);
router.get('/:id', getOrderDetail);
router.post('/checkout', checkout);
router.put('/:id/status', updateOrderStatus);
router.patch('/:id/cancel', cancelOrder);
router.put('/:id/cancel', cancelOrder);
export default router;
