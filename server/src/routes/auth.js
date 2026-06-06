import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { changeCustomerPassword, changePassword, forgotPassword, googleLoginCallback, googleLoginStart, login, me, register, resendVerificationEmail, resetPassword, updateMe, verifyEmail } from '../controllers/authController.js';
import { validateBody } from '../middlewares/validateRequest.js';

const router = Router();

router.post('/register', validateBody({
  fullName: (v) => v ? true : 'Vui lòng nhập họ tên',
  email: (v) => v ? true : 'Vui lòng nhập email',
  password: (v) => v && v.length >= 6 ? true : 'Mật khẩu tối thiểu 6 ký tự'
}), register);

router.post('/login', validateBody({
  email: (v) => v ? true : 'Vui lòng nhập email',
  password: (v) => v ? true : 'Vui lòng nhập mật khẩu'
}), login);

router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/resend-verification', resendVerificationEmail);
router.get('/verify-email', verifyEmail);
router.post('/verify-email', verifyEmail);
router.get('/google', googleLoginStart);
router.get('/google/callback', googleLoginCallback);
router.get('/me', authMiddleware, me);
router.put('/me', authMiddleware, updateMe);
router.put('/change-password', authMiddleware, changePassword);
router.put('/customer/change-password', authMiddleware, changeCustomerPassword);

export default router;
