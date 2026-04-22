import { Request, Response, NextFunction } from 'express';

import { ExpertiseService } from './expertise.service';
import { CreateExpertisePayload, UpdateExpertisePayload } from './expertise.types';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const expertiseService = new ExpertiseService();
const EXPERTISE_LIST_CACHE_PREFIX = 'expertise:list:';
const EXPERTISE_DETAILS_CACHE_PREFIX = 'expertise:detail:';

export class ExpertiseController {
  async getAllExpertises(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { data: result } = await getOrSetListCache<{ expertises: any; total: number }>(
        EXPERTISE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => expertiseService.getAllExpertises(req.query),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.expertises.data, 'Expertises fetched successfully');
      } else {
        res.paginated(
          result.expertises,
          Number(page),
          Number(limit),
          Number(result.total),
          'Expertises fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllExpertises error:', error);
      next(error);
    }
  }

  async getExpertiseById(req: Request, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const { data: expertise } = await getOrSetDetailCache<Record<string, unknown>>(
        EXPERTISE_DETAILS_CACHE_PREFIX,
        { id },
        () => expertiseService.getExpertiseById(Number(id)),
      );
      res.success(expertise, 'Expertise found successfully');
    } catch (error) {
      console.log('getExpertiseById error:', error);
      next(error);
    }
  }

  async createExpertise(req: Request, res: Response, next: NextFunction) {
    try {
      const expertiseData: CreateExpertisePayload = req.body;
      const expertise = await expertiseService.createExpertise(expertiseData);
      await setDetailAndInvalidateList(
        EXPERTISE_DETAILS_CACHE_PREFIX,
        EXPERTISE_LIST_CACHE_PREFIX,
        { id: expertise.id },
        expertise,
      );
      res.created(expertise, 'Expertise created successfully');
    } catch (error) {
      console.log('createExpertise error:', error);
      next(error);
    }
  }

  async updateExpertise(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const expertiseData: UpdateExpertisePayload = req.body;
      const expertise = await expertiseService.updateExpertise(Number(id), expertiseData);
      await setDetailAndInvalidateList(EXPERTISE_DETAILS_CACHE_PREFIX, EXPERTISE_LIST_CACHE_PREFIX, { id }, expertise);
      res.success(expertise, 'Expertise updated successfully');
    } catch (error) {
      console.log('updateExpertise error:', error);
      next(error);
    }
  }

  async deleteExpertise(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const expertise = await expertiseService.deleteExpertise(Number(id));
      await deleteDetailAndInvalidateList(EXPERTISE_DETAILS_CACHE_PREFIX, EXPERTISE_LIST_CACHE_PREFIX, { id });
      res.success(expertise, 'Expertise deleted successfully');
    } catch (error) {
      console.log('deleteExpertise error:', error);
      next(error);
    }
  }

  async deleteExpertiseBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await expertiseService.deleteExpertiseBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        EXPERTISE_DETAILS_CACHE_PREFIX,
        EXPERTISE_LIST_CACHE_PREFIX,
        ids.map((expertiseId) => ({ id: expertiseId })),
      );
      res.success(result, `Expertise(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteExpertiseBulk error:', error);
      next(error);
    }
  }
}
