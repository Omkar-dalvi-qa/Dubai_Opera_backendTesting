import { NextFunction, Request, Response } from 'express';
import { SearchService } from './search.service';

const searchService = new SearchService();

export class SearchController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await searchService.getHealth();
      res.success(data, 'Search external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
