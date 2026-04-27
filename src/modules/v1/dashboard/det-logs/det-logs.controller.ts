import { NextFunction, Response } from 'express';

import { DetLogsService } from './det-logs.service';
import { GetAllDetLogsParams } from './det-logs.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const detLogsService = new DetLogsService();

export class DetLogsController {
  async getAllDetLogs(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'id:desc',
        is_limited,
        is_active,
        transaction_id,
      } = req.query;

      const params: GetAllDetLogsParams = {
        page: Number(page),
        limit: Number(limit),
        search: String(search ?? ''),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active:
          is_active !== undefined && is_active !== null && is_active !== ''
            ? Boolean(is_active)
            : null,
        transaction_id:
          transaction_id !== undefined &&
          transaction_id !== null &&
          String(transaction_id).trim() !== ''
            ? Number(transaction_id)
            : null,
      };

      const result = await detLogsService.getAllDetLogs(params);

      if (is_all) {
        res.success(result.det_logs.data, 'DET logs fetched successfully');
      } else {
        res.paginated(
          result.det_logs,
          Number(page),
          Number(limit),
          Number(result.total),
          'DET logs fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }
}
