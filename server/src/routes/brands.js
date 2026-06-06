import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { createBrandHandler, deleteBrandHandler, listBrands, updateBrandHandler } from '../controllers/brandController.js';

const router = Router();

router.get('/', listBrands);
router.post('/', authMiddleware, createBrandHandler);
router.put('/:id', authMiddleware, updateBrandHandler);
router.delete('/:id', authMiddleware, deleteBrandHandler);

export default router;
