import { Request, Response, NextFunction } from 'express';
import { LanguageService } from './language.service';
import {
  LanguagePayload,
  UpdateLanguagePayload,
  UpdateTranslationPayload,
  BulkTranslationPayload,
} from './language.types';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const languageService = new LanguageService();
const LANGUAGE_LIST_CACHE_PREFIX = 'languages:list:';
const LANGUAGE_DETAILS_CACHE_PREFIX = 'languages:detail:';

export class LanguageController {
  async getLanguagesForProductForm(
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const languages = await languageService.getLanguagesForProductForm();
      res.success(languages, 'Languages fetched successfully');
    } catch (error) {
      console.log('getLanguagesForProductForm error:', error);
      next(error);
    }
  }

  async getAllLanguages(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active, is_translated } = req.query;
      const { data: result } = await getOrSetListCache<{ languages: any; total: number }>(
        LANGUAGE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => languageService.getAllLanguages({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
        is_translated: parseBoolean(is_translated),
      }),
      );

      if (is_all) {
        res.success(result.languages.data, 'Languages fetched successfully');
      } else {
        res.paginated(
          result.languages,
          Number(page),
          Number(limit),
          Number(result.total),
          'Languages fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllLanguages error:', error);
      next(error);
    }
  }

  async getLanguageById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { data: language } = await getOrSetDetailCache<Record<string, unknown>>(
        LANGUAGE_DETAILS_CACHE_PREFIX,
        { id },
        () => languageService.getLanguageById(Number(id)),
      );
      res.success(language, 'Language found successfully');
    } catch (error) {
      console.log('getLanguageById error:', error);
      next(error);
    }
  }

  async createLanguage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: LanguagePayload = req.body;
      const language = await languageService.createLanguage(payload);
      await setDetailAndInvalidateList(
        LANGUAGE_DETAILS_CACHE_PREFIX,
        LANGUAGE_LIST_CACHE_PREFIX,
        { id: language.id },
        language,
      );
      res.created(language, 'Language created successfully');
    } catch (error) {
      console.log('createLanguage error:', error);
      next(error);
    }
  }

  async updateLanguage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateLanguagePayload = req.body;
      const language = await languageService.updateLanguage(Number(id), payload);
      await setDetailAndInvalidateList(LANGUAGE_DETAILS_CACHE_PREFIX, LANGUAGE_LIST_CACHE_PREFIX, { id }, language);
      res.success(language, 'Language updated successfully');
    } catch (error) {
      console.log('updateLanguage error:', error);
      next(error);
    }
  }

  async deleteLanguage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const language = await languageService.deleteLanguage(Number(id));
      await deleteDetailAndInvalidateList(LANGUAGE_DETAILS_CACHE_PREFIX, LANGUAGE_LIST_CACHE_PREFIX, { id });
      res.success(language, 'Language deleted successfully');
    } catch (error) {
      console.log('deleteLanguage error:', error);
      next(error);
    }
  }

  async deleteLanguageBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await languageService.deleteLanguageBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        LANGUAGE_DETAILS_CACHE_PREFIX,
        LANGUAGE_LIST_CACHE_PREFIX,
        ids.map((languageId) => ({ id: languageId })),
      );
      res.success(result, `Language(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteLanguageBulk error:', error);
      next(error);
    }
  }

  async getLanguageTranslations(_: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const translations = await languageService.getLanguageTranslations();
      res.success(translations, 'Language translations fetched successfully');
    } catch (error) {
      console.log('getLanguageTranslations error:', error);
      next(error);
    }
  }

  async getAllLanguageTranslations(_: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const translations = await languageService.getAllLanguageTranslations();
      res.success(translations, 'All language translations fetched successfully');
    } catch (error) {
      console.log('getAllLanguageTranslations error:', error);
      next(error);
    }
  }

  async upsertTranslation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { language_id, key, value } = req.body;

      if (!language_id || !key || value === undefined) {
        res.fail('language_id, key, and value are required');
        return;
      }

      const translation = await languageService.upsertTranslation(
        Number(language_id),
        String(key),
        String(value),
      );

      res.success(translation, 'Translation saved successfully');
    } catch (error) {
      console.log('upsertTranslation error:', error);
      next(error);
    }
  }

  async updateTranslation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: UpdateTranslationPayload = req.body;

      if (!payload.language_id || !payload.key || payload.value === undefined) {
        res.fail('language_id, key, and value are required');
        return;
      }

      const translation = await languageService.updateTranslation(
        payload.language_id,
        payload.key,
        payload.value,
      );

      res.success(translation, 'Translation updated successfully');
    } catch (error) {
      console.log('updateTranslation error:', error);
      next(error);
    }
  }

  async bulkCreateTranslations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: BulkTranslationPayload = req.body;

      if (
        !payload.key ||
        !payload.translations ||
        !Array.isArray(payload.translations) ||
        payload.translations.length === 0
      ) {
        res.fail('key and translations array are required');
        return;
      }

      // Validate each translation has language_id and value
      for (const translation of payload.translations) {
        if (!translation.language_id || translation.value === undefined) {
          res.fail('Each translation must have language_id and value');
          return;
        }
      }

      const translations = await languageService.bulkCreateTranslations(
        payload.key,
        payload.translations,
      );

      res.success(translations, 'Translations created successfully');
    } catch (error) {
      console.log('bulkCreateTranslations error:', error);
      next(error);
    }
  }
}
