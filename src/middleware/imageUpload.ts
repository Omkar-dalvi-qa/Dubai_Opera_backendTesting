import multer from 'multer';
import path from 'path';
import { getDashboardUploadMaxFileSizeBytes } from '@/modules/dashboard/upload/upload.config';

const hasBucketConfig =
  !!(process.env['BUCKET_NAME'] || '').trim() &&
  !!(process.env['BUCKET_HOST'] || '').trim() &&
  !!(process.env['BUCKET_ACCESS_KEY'] || '').trim() &&
  !!(process.env['BUCKET_SECRET_KEY'] || '').trim();

// Configure multer storage
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadPath = path.join(process.cwd(), 'public', 'uploads', 'images');
    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    const basename = path.basename(file.originalname, ext);
    cb(null, `${basename}-${uniqueSuffix}${ext}`);
  },
});

const bucketStorage = multer.memoryStorage();

// File filter for images only
const fileFilter: any = (_req: any, file: any, cb: any) => {
  const allowedMimeTypes = [
    // 🖼 Images
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',

    // 📄 Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',

    // 🤖 Android (Flutter / Native)
    'application/vnd.android.package-archive',
    'application/octet-stream',
    'binary/octet-stream',
    'application/x-apk',
    'application/apk',
    'application/x-android-package-archive',
    'application/zip',

    // 🪟 Windows apps
    'application/vnd.microsoft.portable-executable',
    'application/x-msdownload',
    'application/octet-stream',
    'binary/octet-stream',
    'application/exe',
    'application/x-exe',
    'application/dos-exe',
    'application/x-dosexec',
    'application/msdos-windows',
    'application/x-winexe',
    'application/x-msdos-program',

    // 🌐 Web / packaged builds
    'application/zip',
  ];

  console.log('file.mimetype ====>', file.mimetype);

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type. Only allowed types: ${allowedMimeTypes.join(', ')}`));
  }
};

// Create multer upload instance
const upload = multer({
  storage: hasBucketConfig ? bucketStorage : storage,
  fileFilter,
  limits: {
    fileSize: getDashboardUploadMaxFileSizeBytes(),
  },
});

export default upload;
