import { Router } from 'express';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware.js';
import { getAdminNotifications, getDashboardStats, getInventoryLogs, resetShoppingData } from '../controllers/adminController.js';

const router = Router();

router.use(authMiddleware);
router.use(adminMiddleware);
router.get('/dashboard-stats', getDashboardStats);
router.get('/inventory-logs', getInventoryLogs);
router.get('/notifications', getAdminNotifications);
router.post('/reset-shopping-data', resetShoppingData);

export default router;
