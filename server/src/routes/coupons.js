import { Router } from 'express';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware.js';
import { couponStatsHandler, createCouponHandler, deleteCouponHandler, getCouponDetail, listCoupons, recordCouponUsage, updateCouponHandler, validateCouponHandler } from '../controllers/couponController.js';

const router = Router();

router.post('/validate', authMiddleware, validateCouponHandler);
router.get('/', authMiddleware, adminMiddleware, listCoupons);
router.get('/stats', authMiddleware, adminMiddleware, couponStatsHandler);
router.get('/:id', authMiddleware, adminMiddleware, getCouponDetail);
router.post('/', authMiddleware, adminMiddleware, createCouponHandler);
router.put('/:id', authMiddleware, adminMiddleware, updateCouponHandler);
router.delete('/:id', authMiddleware, adminMiddleware, deleteCouponHandler);
router.post('/usage', authMiddleware, adminMiddleware, recordCouponUsage);

export default router;
