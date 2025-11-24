import { Request, Response } from 'express';
import { LanguageService } from './language.services';
import { LanguagePayload, UpdateLanguagePayload } from './language.types';

const languageService = new LanguageService();

export class LanguageController {
  async getAllLanguages(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { languages, total } = await languageService.getAllLanguages({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(languages.data, 'Languages fetched successfully');
      } else {
        res.paginated(
          languages,
          Number(page),
          Number(limit),
          Number(total),
          'Languages fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllLanguages error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getLanguageById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const language = await languageService.getLanguageById(String(id));
      res.success(language, 'Language found successfully');
    } catch (error) {
      console.log('getLanguageById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createLanguage(req: Request, res: Response): Promise<void> {
    try {
      const payload: LanguagePayload = req.body;
      const language = await languageService.createLanguage(payload);
      res.created(language, 'Language created successfully');
    } catch (error) {
      console.log('createLanguage error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateLanguage(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateLanguagePayload = req.body;
      const language = await languageService.updateLanguage(String(id), payload);
      res.success(language, 'Language updated successfully');
    } catch (error) {
      console.log('updateLanguage error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteLanguage(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const language = await languageService.deleteLanguage(String(id));
      res.success(language, 'Language deleted successfully');
    } catch (error) {
      console.log('deleteLanguage error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getLanguageTranslations(req: Request, res: Response): Promise<void> {
    try {
     
      const translations = await languageService.getLanguageTranslations();
      res.success(translations, 'Language translations fetched successfully');
    } catch (error) {
      console.log('getLanguageTranslations error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
