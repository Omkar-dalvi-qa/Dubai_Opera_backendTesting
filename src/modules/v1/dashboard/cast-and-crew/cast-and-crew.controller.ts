import { Request, Response, NextFunction } from 'express';

import { CastAndCrewService } from './cast-and-crew.service';
import { CreateCastAndCrewPayload, UpdateCastAndCrewPayload } from './cast-and-crew.types';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const castAndCrewService = new CastAndCrewService();
const CAST_AND_CREW_LIST_CACHE_PREFIX = 'cast-and-crew:list:';
const CAST_AND_CREW_DETAILS_CACHE_PREFIX = 'cast-and-crew:detail:';

export class CastAndCrewController {
  async getAllCastAndCrew(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { data: result } = await getOrSetListCache<{ castAndCrew: any; total: number }>(
        CAST_AND_CREW_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => castAndCrewService.getAllCastAndCrew(req.query),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.castAndCrew.data, 'Cast and crew fetched successfully');
      } else {
        res.paginated(
          result.castAndCrew,
          Number(page),
          Number(limit),
          Number(result.total),
          'Cast and crew fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getCastAndCrewById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const { data: row } = await getOrSetDetailCache<Record<string, unknown>>(
        CAST_AND_CREW_DETAILS_CACHE_PREFIX,
        { id },
        () => castAndCrewService.getCastAndCrewById(Number(id)),
      );
      res.success(row, 'Cast and crew found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createCastAndCrew(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: CreateCastAndCrewPayload = req.body;
      const row = await castAndCrewService.createCastAndCrew(payload);
      await setDetailAndInvalidateList(
        CAST_AND_CREW_DETAILS_CACHE_PREFIX,
        CAST_AND_CREW_LIST_CACHE_PREFIX,
        { id: row.id },
        row,
      );
      res.created(row, 'Cast and crew created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateCastAndCrew(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCastAndCrewPayload = req.body;
      const row = await castAndCrewService.updateCastAndCrew(Number(id), payload);
      await setDetailAndInvalidateList(
        CAST_AND_CREW_DETAILS_CACHE_PREFIX,
        CAST_AND_CREW_LIST_CACHE_PREFIX,
        { id },
        row,
      );
      res.success(row, 'Cast and crew updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteCastAndCrew(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const row = await castAndCrewService.deleteCastAndCrew(Number(id));
      await deleteDetailAndInvalidateList(
        CAST_AND_CREW_DETAILS_CACHE_PREFIX,
        CAST_AND_CREW_LIST_CACHE_PREFIX,
        { id },
      );
      res.success(row, 'Cast and crew deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteCastAndCrewBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map(s => parseInt(s.trim(), 10))
        .filter(n => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid ID is required');
      }
      const result = await castAndCrewService.deleteCastAndCrewBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        CAST_AND_CREW_DETAILS_CACHE_PREFIX,
        CAST_AND_CREW_LIST_CACHE_PREFIX,
        ids.map((rowId) => ({ id: rowId })),
      );
      res.success(result, `Cast and crew deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
