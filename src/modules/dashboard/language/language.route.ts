import { Router } from 'express';
import { LanguageController } from './language.controller';
import {
  createLanguageBodySchema,
  getAllLanguagesQuerySchema,
  languageIdParamsSchema,
  updateLanguageBodySchema,
} from './language.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const languageController = new LanguageController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllLanguagesQuerySchema,
  }),
  languageController.getAllLanguages.bind(languageController),
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: languageIdParamsSchema,
  }),
  languageController.getLanguageById.bind(languageController),
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createLanguageBodySchema,
  }),
  languageController.createLanguage.bind(languageController),
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: languageIdParamsSchema,
    body: updateLanguageBodySchema,
  }),
  languageController.updateLanguage.bind(languageController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: languageIdParamsSchema,
  }),
  languageController.deleteLanguage.bind(languageController),
);

router.get(
  '/language-translations',
  verifyUserToken,
  languageController.getLanguageTranslations.bind(languageController),
);

export default router;