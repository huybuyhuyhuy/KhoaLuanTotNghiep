import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { createSupplierHandler, deleteSupplierHandler, getSupplierDetail, listSuppliers, supplierStatistics, updateSupplierHandler } from '../controllers/supplierController.js';

const router = Router();

router.get('/statistics', authMiddleware, supplierStatistics);
router.get('/', authMiddleware, listSuppliers);
router.get('/:id', authMiddleware, getSupplierDetail);
router.post('/', authMiddleware, createSupplierHandler);
router.put('/:id', authMiddleware, updateSupplierHandler);
router.delete('/:id', authMiddleware, deleteSupplierHandler);

export default router;
