import multer from 'multer';
import { Router } from 'express';
import { TerminalCommandsController } from './terminal-commands.controller';
import {
  terminalCommandIdParamsSchema,
  createTerminalCommandBodySchema,
  updateTerminalCommandBodySchema,
} from './terminal-commands.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new TerminalCommandsController();
const router = Router();
const screenshotUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type'));
  },
});



router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: terminalCommandIdParamsSchema,
  }),
  controller.getById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createTerminalCommandBodySchema,
  }),
  controller.create,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: terminalCommandIdParamsSchema,
    body: updateTerminalCommandBodySchema,
  }),
  controller.update,
);

router.post(
  '/screenshot-upload',
  // verifyUserToken,
  screenshotUpload.single('file'),
  controller.uploadScreenshot,
);

export default router;
