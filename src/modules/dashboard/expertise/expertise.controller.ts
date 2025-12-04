import { Request, Response } from 'express';

import { ExpertiseService } from './expertise.service';
import { CreateExpertisePayload, UpdateExpertisePayload } from './expertise.types';

const expertiseService = new ExpertiseService();

export class ExpertiseController {
  async getAllExpertises(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { expertises, total } = await expertiseService.getAllExpertises(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(
          expertises.data,
          'Expertises fetched successfully'
        );
      } else {
        res.paginated(
          expertises,
          Number(page),
          Number(limit),
          Number(total),
          'Expertises fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllExpertises error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getExpertiseById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const expertise = await expertiseService.getExpertiseById(String(id));
      res.success(expertise, 'Expertise found successfully');
    } catch (error) {
      console.log('getExpertiseById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createExpertise(req: Request, res: Response) {
    try {
      const expertiseData: CreateExpertisePayload = req.body;
      const expertise = await expertiseService.createExpertise(expertiseData);
      res.created(expertise, 'Expertise created successfully');
    } catch (error) {
      console.log('createExpertise error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateExpertise(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const expertiseData: UpdateExpertisePayload = req.body;
      const expertise = await expertiseService.updateExpertise(String(id), expertiseData);
      res.success(expertise, 'Expertise updated successfully');
    } catch (error) {
      console.log('updateExpertise error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteExpertise(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const expertise = await expertiseService.deleteExpertise(String(id));
      res.success(expertise, 'Expertise deleted successfully');
    } catch (error) {
      console.log('deleteExpertise error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

