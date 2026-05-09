import { NextFunction, Request, Response } from 'express';
import { ContentService } from './content.service';

const contentService = new ContentService();

export class ContentController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await contentService.getHealth();
      res.success(data, 'Content external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
