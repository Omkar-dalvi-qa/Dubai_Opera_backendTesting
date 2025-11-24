import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { UploadController } from './upload.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const uploadController = new UploadController();

// Configure multer storage
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadPath = path.join(process.cwd(), 'public', 'uploads', 'images');
    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    // Generate unique filename: timestamp-random-originalname
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const basename = path.basename(file.originalname, ext);
    const filename = `${basename}-${uniqueSuffix}${ext}`;
    cb(null, filename);
  },
});

// File filter for images only
const fileFilter = (_req: unknown, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
  }
};

// Configure multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

const router = Router();

// Single image upload
router.post(
  '/image',
  verifyUserToken,
  upload.single('image'),
  uploadController.uploadImage.bind(uploadController),
);

// Multiple images upload
router.post(
  '/images',
  verifyUserToken,
  upload.array('images', 10), // Max 10 images
  uploadController.uploadMultipleImages.bind(uploadController),
);

export default router;

