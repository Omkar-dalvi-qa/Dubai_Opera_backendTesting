import { Router } from 'express';
import { ScheduleTemplateController } from './schedule-template.controller';
import { validateRequest } from '@/middleware/validateRequest';
import { createScheduleTemplateSchema, getScheduleTemplatesQuerySchema, moveTemplateBlockSchema, deleteScheduleTemplateParamsSchema, copyScheduleTemplateSchema } from './schedule-template.validator';
import { verifyUserToken } from '@/middleware/authmiddleware';

const scheduleTemplateController = new ScheduleTemplateController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({ query: getScheduleTemplatesQuerySchema }),
  scheduleTemplateController.getTemplates.bind(scheduleTemplateController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({ body: createScheduleTemplateSchema }),
  scheduleTemplateController.create.bind(scheduleTemplateController),
);

router.patch(
  '/move',
  verifyUserToken,
  validateRequest({ body: moveTemplateBlockSchema }),
  scheduleTemplateController.moveBlock.bind(scheduleTemplateController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({ params: deleteScheduleTemplateParamsSchema }),
  scheduleTemplateController.deleteTemplate.bind(scheduleTemplateController),
);

router.post(
  '/copy-from-previous',
  verifyUserToken,
  validateRequest({ body: copyScheduleTemplateSchema }),
  scheduleTemplateController.copyFromPrevious.bind(scheduleTemplateController),
);

export default router;
