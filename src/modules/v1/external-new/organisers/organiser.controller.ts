import { NextFunction, Request, Response } from 'express';
import { OrganiserService } from './organiser.service';

const organiserService = new OrganiserService();

export class OrganiserController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organiserService.getHealth();
      res.success(data, 'Organiser external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
