import { Response } from 'express';

import { GenderService } from './gender.service';
import { CreateGenderPayload, UpdateGenderPayload } from './gender.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const genderService = new GenderService();

export class GenderController {
  async getAllGenders(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { genders, total } = await genderService.getAllGenders(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getGenderById(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    try {
      const gender = await genderService.getGenderById(String(id));
      res.success(gender, 'Gender found successfully');
    } catch (error) {
      console.log('getGenderById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createGender(req: AuthenticatedRequest, res: Response) {
    try {
      const genderData: CreateGenderPayload = req.body;
      const gender = await genderService.createGender(genderData);
      res.created(gender, 'Gender created successfully');
    } catch (error) {
      console.log('createGender error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateGender(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const genderData: UpdateGenderPayload = req.body;
      const gender = await genderService.updateGender(String(id), genderData);
      res.success(gender, 'Gender updated successfully');
    } catch (error) {
      console.log('updateGender error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteGender(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const gender = await genderService.deleteGender(String(id));
      res.success(gender, 'Gender deleted successfully');
    } catch (error) {
      console.log('deleteGender error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}


