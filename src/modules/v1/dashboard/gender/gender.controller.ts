import { Request, Response, NextFunction } from 'express';
import { GenderService } from './gender.service';
import { GenderPayload, UpdateGenderPayload } from './gender.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  deleteDetailAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const genderService = new GenderService();
const GENDER_LIST_CACHE_PREFIX = 'genders:list:';
const GENDER_DETAILS_CACHE_PREFIX = 'genders:detail:';

export class GenderController {
  async getAllGenders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited } = req.query;
      const { data: result } = await getOrSetListCache<{ genders: any; total: number }>(
        GENDER_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => genderService.getAllGenders({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      }),
      );

      if (is_all) {
        res.success(result.genders.data, 'Genders fetched successfully');
      } else {
        res.paginated(
          result.genders,
          Number(page),
          Number(limit),
          Number(result.total),
          'Genders fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllGenders error:', error);
      next(error);
    }
  }

  async getGenderById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { data: gender } = await getOrSetDetailCache<Record<string, unknown>>(
        GENDER_DETAILS_CACHE_PREFIX,
        { id },
        () => genderService.getGenderById(Number(id)),
      );
      res.success(gender, 'Gender found successfully');
    } catch (error) {
      console.log('getGenderById error:', error);
      next(error);
    }
  }

  async createGender(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: GenderPayload = req.body;
      const gender = await genderService.createGender(payload, req.user);
      await setDetailAndInvalidateList(
        GENDER_DETAILS_CACHE_PREFIX,
        GENDER_LIST_CACHE_PREFIX,
        { id: gender.id },
        gender,
      );
      res.created(gender, 'Gender created successfully');
    } catch (error) {
      console.log('createGender error:', error);
      next(error);
    }
  }

  async updateGender(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateGenderPayload = req.body;
      const gender = await genderService.updateGender(Number(id), payload);
      await setDetailAndInvalidateList(GENDER_DETAILS_CACHE_PREFIX, GENDER_LIST_CACHE_PREFIX, { id }, gender);
      res.success(gender, 'Gender updated successfully');
    } catch (error) {
      console.log('updateGender error:', error);
      next(error);
    }
  }

  async deleteGender(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const gender = await genderService.deleteGender(Number(id));
      await deleteDetailAndInvalidateList(GENDER_DETAILS_CACHE_PREFIX, GENDER_LIST_CACHE_PREFIX, { id });
      res.success(gender, 'Gender deleted successfully');
    } catch (error) {
      console.log('deleteGender error:', error);
      next(error);
    }
  }
}
