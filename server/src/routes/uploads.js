import express from 'express';
import { uploadAvatar, uploadImage } from '../controllers/uploadController.js';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post('/image', authMiddleware, adminMiddleware, uploadImage);
router.post('/avatar', authMiddleware, uploadAvatar);

export default router;
