import { NextFunction, Response } from 'express';
import { SearchService } from './search.service';
import { ExternalRequest } from '@/middleware/externalAuth';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

const searchService = new SearchService();

type SearchLogContext = {
  operation: string;
  distributorId?: number;
  searchQuery?: string;
};

function logSearchFetched(ctx: SearchLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_search_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.searchQuery ? { searchQuery: ctx.searchQuery } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External search fetched',
  );
}

function logSearchFailed(ctx: SearchLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_search_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.searchQuery ? { searchQuery: ctx.searchQuery } : {}),
      err: error,
    },
    'External search failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'search.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.searchQuery ? { searchQuery: ctx.searchQuery } : {}),
  });
}

export class SearchController {
  async search(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const searchQuery = String((req.query as { search?: string }).search ?? '').trim() || undefined;
    const ctx: SearchLogContext = {
      operation: 'search',
      distributorId: req.distributor?.id,
      searchQuery,
    };

    try {
      const data = await searchService.search(req);
      const resultCount = Array.isArray(data?.data) ? data.data.length : undefined;
      logSearchFetched(ctx, resultCount);
      res.success(data, 'Search fetched successfully');
    } catch (error) {
      logSearchFailed(ctx, error);
      next(error);
    }
  }
}
