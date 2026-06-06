import { Router } from 'express';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware.js';
import { createBannerHandler, deleteBannerHandler, listAdminBanners, listBanners, updateBannerHandler } from '../controllers/bannerController.js';

const router = Router();

router.get('/', listBanners);
router.get('/admin', authMiddleware, adminMiddleware, listAdminBanners);
router.post('/', authMiddleware, adminMiddleware, createBannerHandler);
router.put('/:id', authMiddleware, adminMiddleware, updateBannerHandler);
router.delete('/:id', authMiddleware, adminMiddleware, deleteBannerHandler);

export default router;
