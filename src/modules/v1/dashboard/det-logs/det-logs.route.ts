import { Router } from 'express';

import { DetLogsController } from './det-logs.controller';
import { getAllDetLogsQuerySchema } from './det-logs.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const detLogsController = new DetLogsController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllDetLogsQuerySchema,
  }),
  detLogsController.getAllDetLogs,
);

export default router;
