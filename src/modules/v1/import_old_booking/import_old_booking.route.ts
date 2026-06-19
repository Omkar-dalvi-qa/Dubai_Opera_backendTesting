import { Router } from 'express';
import multer from 'multer';
import { ImportOldBookingController } from './import_old_booking.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isAllowedMime = [
      'text/csv',
      'text/plain',
      'application/csv',
      'application/vnd.ms-excel',
      'application/octet-stream',
    ].includes(file.mimetype);
    if (isAllowedMime || file.originalname.toLowerCase().endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are accepted'));
    }
  },
});

const controller = new ImportOldBookingController();
const router = Router();

router.use(verifyUserToken);

router.get('/products', controller.getProducts);
router.get('/schedules/:productId', controller.getSchedules);
router.post('/verify', upload.single('file') as any, controller.verifyCsv);
router.post('/', upload.single('file') as any, controller.importCsv);
router.delete('/schedule/:scheduleId', controller.deleteSchedule);

export default router;
