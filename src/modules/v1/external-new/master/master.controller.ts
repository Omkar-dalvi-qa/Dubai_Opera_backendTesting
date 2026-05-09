import { NextFunction, Request, Response } from 'express';
import { MasterService } from './master.service';

const masterService = new MasterService();

export class MasterController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await masterService.getHealth();
      res.success(data, 'Master external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
