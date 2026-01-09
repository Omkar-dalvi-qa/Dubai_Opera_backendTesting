import { Request, Response, NextFunction } from 'express';
import { GenderService } from './gender.service';
import { GenderPayload, UpdateGenderPayload } from './gender.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const genderService = new GenderService();

export class GenderController {
  async getAllGenders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited } = req.query;

      const { genders, total } = await genderService.getAllGenders({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(genders.data, 'Genders fetched successfully');
      } else {
        res.paginated(
          genders,
          Number(page),
          Number(limit),
          Number(total),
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
      const gender = await genderService.getGenderById(Number(id));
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
      res.success(gender, 'Gender deleted successfully');
    } catch (error) {
      console.log('deleteGender error:', error);
      next(error);
    }
  }
}
