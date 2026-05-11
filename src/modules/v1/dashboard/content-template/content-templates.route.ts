import { Router } from 'express';
import { ContentTemplateController } from './content-templates.controller';
import {
  contentTemplateIdParamsSchema,
  createContentTemplateBodySchema,
  getAllContentTemplatesQuerySchema,
  updateContentTemplateBodySchema,
  deleteBulkContentTemplateQuerySchema,
} from './content-templates.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const contentTemplateController = new ContentTemplateController();
const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllContentTemplatesQuerySchema,
  }),
  contentTemplateController.getAllContentTemplates,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: contentTemplateIdParamsSchema,
  }),
  contentTemplateController.getContentTemplateById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createContentTemplateBodySchema,
  }),
  contentTemplateController.createContentTemplate,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: contentTemplateIdParamsSchema,
    body: updateContentTemplateBodySchema,
  }),
  contentTemplateController.updateContentTemplate,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkContentTemplateQuerySchema,
  }),
  contentTemplateController.deleteContentTemplateBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: contentTemplateIdParamsSchema,
  }),
  contentTemplateController.deleteContentTemplate,
);

export default router;
