import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import {
  createImportReceiptHandler,
  getImportReceiptDashboardStats,
  getImportReceiptDetail,
  listImportHistory,
  listImportReceipts,
} from '../controllers/importReceiptController.js';

const router = Router();

router.use(authMiddleware);
router.get('/statistics', getImportReceiptDashboardStats);
router.get('/history', listImportHistory);
router.get('/', listImportReceipts);
router.get('/:id', getImportReceiptDetail);
router.post('/', createImportReceiptHandler);

export default router;
