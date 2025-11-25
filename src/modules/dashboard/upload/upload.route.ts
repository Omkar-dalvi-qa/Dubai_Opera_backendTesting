import { Router } from 'express';
import { UploadController } from './upload.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';
import upload from '@/middleware/imageUpload';

const router = Router();
const uploadController = new UploadController();

// Single image upload
router.post(
  '/image',
  verifyUserToken,
  upload.single('image'),
  uploadController.uploadImage.bind(uploadController)
);

// Multiple images upload
router.post(
  '/images',
  verifyUserToken,
  upload.array('images', 10),
  uploadController.uploadMultipleImages.bind(uploadController)
);

export default router;
