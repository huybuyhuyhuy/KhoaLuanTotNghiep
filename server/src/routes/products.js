import { Router } from 'express';
import { createProductHandler, deleteProductHandler, getProductDetail, getProductFullDetail, getProductReviewEligibilityHandler, getProductVariantSelection, listAdminReviews, listMaterials, listProductReviews, listProductVariants, listProducts, moderateReview, submitProductReview, updateProductHandler } from '../controllers/productController.js';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/materials', listMaterials);
router.get('/reviews/admin', authMiddleware, adminMiddleware, listAdminReviews);
router.put('/reviews/admin/:reviewId', authMiddleware, adminMiddleware, moderateReview);
router.get('/', listProducts);
router.get('/full/:id', getProductFullDetail);
router.get('/:id/reviews/eligibility', authMiddleware, getProductReviewEligibilityHandler);
router.get('/:id/reviews', listProductReviews);
router.post('/:id/reviews', authMiddleware, submitProductReview);
router.get('/:id/variants', listProductVariants);
router.get('/:id/variant', getProductVariantSelection);
router.get('/:id', getProductDetail);
router.post('/', authMiddleware, adminMiddleware, createProductHandler);
router.put('/:id', authMiddleware, adminMiddleware, updateProductHandler);
router.delete('/:id', authMiddleware, adminMiddleware, deleteProductHandler);

export default router;
