import { Request, Response, NextFunction } from 'express';
import { ScreenService } from './screen.service';
import { ScreenPayload, UpdateScreenPayload } from './screen.types';
import { parseBoolean } from '@/utils/commonFunctions';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const screenService = new ScreenService();

function parseOptionalInt(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export class ScreenController {
  async getAllScreens(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'sort_order:asc,created_at:desc',
        is_limited,
        is_active,
        business_unit_id,
        location_id,
        sub_location_id,
      } = req.query;

      const { screens, total } = await screenService.getAllScreens({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
        business_unit_id: parseOptionalInt(business_unit_id),
        location_id: parseOptionalInt(location_id),
        sub_location_id: parseOptionalInt(sub_location_id),
      });

      if (is_all) {
        res.success(screens.data, 'Screens fetched successfully');
      } else {
        res.paginated(
          screens,
          Number(page),
          Number(limit),
          Number(total),
          'Screens fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllScreens error:', error);
      next(error);
    }
  }

  async getScreensForScheduler(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const business_unit_id = Number(req.query['business_unit_id']);
      const screens = await screenService.getScreensForScheduler(business_unit_id, req.user);
      res.success(screens, 'Screens fetched successfully');
    } catch (error) {
      console.log('getScreensForScheduler error:', error);
      next(error);
    }
  }

  async getScreenById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const screen = await screenService.getScreenById(Number(id));
      res.success(screen, 'Screen found successfully');
    } catch (error) {
      console.log('getScreenById error:', error);
      next(error);
    }
  }

  async createScreen(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: ScreenPayload = req.body;
      const screen = await screenService.createScreen(payload);
      res.created(screen, 'Screen created successfully');
    } catch (error) {
      console.log('createScreen error:', error);
      next(error);
    }
  }

  async updateScreen(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateScreenPayload = req.body;
      const screen = await screenService.updateScreen(Number(id), payload);
      res.success(screen, 'Screen updated successfully');
    } catch (error) {
      console.log('updateScreen error:', error);
      next(error);
    }
  }

  async deleteScreen(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const screen = await screenService.deleteScreen(Number(id));
      res.success(screen, 'Screen deleted successfully');
    } catch (error) {
      console.log('deleteScreen error:', error);
      next(error);
    }
  }

  async deleteScreenBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await screenService.deleteScreenBulk(ids);
      res.success(result, `Screen(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteScreenBulk error:', error);
      next(error);
    }
  }
}
