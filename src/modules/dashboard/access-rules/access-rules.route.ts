import { Router } from 'express';

import { AccessRuleController } from './access-rules.controller';
import {
  createAccessRuleBodySchema,
  getAllAccessRulesQuerySchema,
  accessRuleIdParamsSchema,
  updateAccessRuleBodySchema,
} from './access-rules.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const accessRuleController = new AccessRuleController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllAccessRulesQuerySchema,
  }),
  accessRuleController.getAllAccessRules,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: accessRuleIdParamsSchema,
  }),
  accessRuleController.getAccessRuleById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createAccessRuleBodySchema,
  }),
  accessRuleController.createAccessRule,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: accessRuleIdParamsSchema,
    body: updateAccessRuleBodySchema,
  }),
  accessRuleController.updateAccessRule,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: accessRuleIdParamsSchema,
  }),
  accessRuleController.deleteAccessRule,
);

export default router;

