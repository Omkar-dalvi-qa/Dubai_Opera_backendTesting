import { NextFunction, Response } from 'express';
import { SearchService } from './search.service';
import { ExternalRequest } from '@/middleware/externalAuth';

const searchService = new SearchService();

export class SearchController {
  

  async search(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await searchService.search(req);
      res.success(data, 'Search fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
