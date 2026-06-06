import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { createCategoryHandler, deleteCategoryHandler, listCategories, updateCategoryHandler } from '../controllers/categoryController.js';

const router = Router();

router.get('/', listCategories);
router.post('/', authMiddleware, createCategoryHandler);
router.put('/:id', authMiddleware, updateCategoryHandler);
router.delete('/:id', authMiddleware, deleteCategoryHandler);

export default router;
