import { Router } from 'express';
import { EventSchedulerController } from './event-scheduler.controller';
import {
  copySchedulerScheduleBodySchema,
  createSchedulerOccurrenceBodySchema,
  getEventSchedulerConfigsQuerySchema,
  getEventSchedulerEventsQuerySchema,
  updateSchedulerOccurrenceBodySchema,
  updateSchedulerOccurrenceParamsSchema,
} from './event-scheduler.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const controller = new EventSchedulerController();

const router = Router();

router.get(
  '/configs',
  verifyUserToken,
  validateRequest({
    query: getEventSchedulerConfigsQuerySchema,
  }),
  controller.getConfigs.bind(controller),
);

router.get(
  '/events',
  verifyUserToken,
  validateRequest({
    query: getEventSchedulerEventsQuerySchema,
  }),
  controller.getEvents.bind(controller),
);

router.post(
  '/occurrences',
  verifyUserToken,
  validateRequest({
    body: createSchedulerOccurrenceBodySchema,
  }),
  controller.createOccurrence.bind(controller),
);

router.post(
  '/occurrences/copy',
  verifyUserToken,
  validateRequest({
    body: copySchedulerScheduleBodySchema,
  }),
  controller.copySchedule.bind(controller),
);

router.patch(
  '/occurrences/:id',
  verifyUserToken,
  validateRequest({
    params: updateSchedulerOccurrenceParamsSchema,
    body: updateSchedulerOccurrenceBodySchema,
  }),
  controller.updateOccurrence.bind(controller),
);

router.delete(
  '/occurrences/:id',
  verifyUserToken,
  validateRequest({
    params: updateSchedulerOccurrenceParamsSchema,
  }),
  controller.deleteOccurrence.bind(controller),
);

export default router;
