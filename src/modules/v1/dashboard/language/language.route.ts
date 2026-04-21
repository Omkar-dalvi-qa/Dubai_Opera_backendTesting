import { Router } from 'express';
import { LanguageController } from './language.controller';
import {
  createLanguageBodySchema,
  getAllLanguagesQuerySchema,
  languageIdParamsSchema,
  updateLanguageBodySchema,
  updateTranslationBodySchema,
  bulkTranslationBodySchema,
  deleteBulkLanguageQuerySchema,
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
  '/product-form',
  verifyUserToken,
  languageController.getLanguagesForProductForm.bind(languageController),
);

router.get(
  '/translated',
  languageController.getLanguageTranslations.bind(languageController),
);

router.get(
  '/translations/all',
  verifyUserToken,
  languageController.getAllLanguageTranslations.bind(languageController),
);

router.post(
  '/translations/upsert',
  verifyUserToken,
  languageController.upsertTranslation.bind(languageController),
);

router.put(
  '/translations/update',
  verifyUserToken,
  validateRequest({
    body: updateTranslationBodySchema,
  }),
  languageController.updateTranslation.bind(languageController),
);

router.post(
  '/translations/bulk',
  verifyUserToken,
  validateRequest({
    body: bulkTranslationBodySchema,
  }),
  languageController.bulkCreateTranslations.bind(languageController),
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
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkLanguageQuerySchema,
  }),
  languageController.deleteLanguageBulk.bind(languageController),
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: languageIdParamsSchema,
  }),
  languageController.deleteLanguage.bind(languageController),
);



export default router;