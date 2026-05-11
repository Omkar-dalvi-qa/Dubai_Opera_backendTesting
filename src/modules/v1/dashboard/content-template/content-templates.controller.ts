import { NextFunction, Response } from 'express';
import { ContentTemplateService } from './content-templates.service';
import {
  CreateContentTemplatePayload,
  // GetAllContentTemplatesParams,
  UpdateContentTemplatePayload,
} from './content-templates.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const contentTemplateService = new ContentTemplateService();
const CONTENT_TEMPLATE_LIST_CACHE_PREFIX = 'content_templates:list:';
const CONTENT_TEMPLATE_DETAILS_CACHE_PREFIX = 'content_templates:detail:';

export class ContentTemplateController {
  async getAllContentTemplates(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        is_active,
        content_type,
      } = req.query;

      const { data: result } = await getOrSetListCache<{ contentTemplates: any; total: number }>(
        CONTENT_TEMPLATE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () =>
          contentTemplateService.getAllContentTemplates({
            page: Number(page),
            limit: Number(limit),
            search: String(search || ''),
            is_all: String(is_all) === 'true',
            sort: String(sort),
            is_limited: String(is_limited) === 'true',
            is_active: is_active !== undefined ? String(is_active) === 'true' : null,
            content_type: content_type ? (String(content_type) as any) : null,
          }),
      );

      if (String(is_all) === 'true') {
        res.success(result.contentTemplates.data, 'Content templates fetched successfully');
      } else {
        res.paginated(
          result.contentTemplates,
          Number(page),
          Number(limit),
          Number(result.total),
          'Content templates fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getContentTemplateById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { data: contentTemplate } = await getOrSetDetailCache<Record<string, unknown>>(
        CONTENT_TEMPLATE_DETAILS_CACHE_PREFIX,
        { id },
        () => contentTemplateService.getContentTemplateById(Number(id)),
      );
      res.success(contentTemplate, 'Content template found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createContentTemplate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateContentTemplatePayload = req.body;
      const contentTemplate = await contentTemplateService.createContentTemplate(payload);
      await setDetailAndInvalidateList(
        CONTENT_TEMPLATE_DETAILS_CACHE_PREFIX,
        CONTENT_TEMPLATE_LIST_CACHE_PREFIX,
        { id: contentTemplate.id },
        contentTemplate,
      );
      res.created(contentTemplate, 'Content template created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateContentTemplate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateContentTemplatePayload = req.body;
      const contentTemplate = await contentTemplateService.updateContentTemplate(Number(id), payload);
      await setDetailAndInvalidateList(
        CONTENT_TEMPLATE_DETAILS_CACHE_PREFIX,
        CONTENT_TEMPLATE_LIST_CACHE_PREFIX,
        { id: Number(id) },
        contentTemplate,
      );
      res.success(contentTemplate, 'Content template updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteContentTemplate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const contentTemplate = await contentTemplateService.deleteContentTemplate(Number(id));
      await deleteDetailAndInvalidateList(
        CONTENT_TEMPLATE_DETAILS_CACHE_PREFIX,
        CONTENT_TEMPLATE_LIST_CACHE_PREFIX,
        { id: Number(id) },
      );
      res.success(contentTemplate, 'Content template deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteContentTemplateBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));

      if (!ids.length) {
        throw new Error('At least one valid content template ID is required');
      }

      const result = await contentTemplateService.deleteContentTemplateBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        CONTENT_TEMPLATE_DETAILS_CACHE_PREFIX,
        CONTENT_TEMPLATE_LIST_CACHE_PREFIX,
        ids.map((id) => ({ id })),
      );
      res.success(result, `Content template(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
