import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import {
  createMomoPayment,
  createVnpayPayment,
  verifyMomoReturn,
  verifyVnpayReturn,
} from '../controllers/paymentController.js';

const router = Router();

router.post('/vnpay/create', authMiddleware, createVnpayPayment);
router.get('/vnpay/return', verifyVnpayReturn);
router.post('/momo/create', authMiddleware, createMomoPayment);
router.get('/momo/return', verifyMomoReturn);

export default router;
