import { Router } from 'express';
import { EventController } from './event.controller';
import { eventSchedulerBlocksQuerySchema } from './event.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const eventController = new EventController();

const router = Router();

router.get(
  '/scheduler-blocks',
  verifyUserToken,
  validateRequest({
    query: eventSchedulerBlocksQuerySchema,
  }),
  eventController.getSchedulerBlocks.bind(eventController),
);

export default router;
