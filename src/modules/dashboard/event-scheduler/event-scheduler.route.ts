import { Router } from 'express';
import { EventSchedulerController } from './event-scheduler.controller';
import { getEventSchedulerEventsQuerySchema } from './event-scheduler.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new EventSchedulerController();

const router = Router();

router.get(
  '/events',
  verifyUserToken,
  validateRequest({
    query: getEventSchedulerEventsQuerySchema,
  }),
  controller.getEvents.bind(controller),
);

export default router;
