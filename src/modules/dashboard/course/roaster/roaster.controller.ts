import { Request, Response, NextFunction } from 'express';
import { RoasterService } from './roaster.service';

const roasterService = new RoasterService();

export class RoasterController {
  async getRoasterData(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id, instructor_ids } = req.query;

      // Parse instructor_ids - can be comma-separated string or array
      // If empty or not provided, will fetch all instructors in the service
      let instructorIdsArray: number[] = [];
      if (instructor_ids) {
        if (typeof instructor_ids === 'string' && instructor_ids.trim() !== '') {
          instructorIdsArray = instructor_ids
            .split(',')
            .map(id => Number.parseInt(id.trim(), 10))
            .filter(id => !isNaN(id) && id > 0);
        } else if (Array.isArray(instructor_ids) && instructor_ids.length > 0) {
          instructorIdsArray = instructor_ids
            .map(id => Number.parseInt(String(id), 10))
            .filter(id => !isNaN(id) && id > 0);
        }
      }

      const result = await roasterService.getRoasterData(
        Number(business_unit_id),
        instructorIdsArray,
      );

      res.success(result, 'Roaster data retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}
