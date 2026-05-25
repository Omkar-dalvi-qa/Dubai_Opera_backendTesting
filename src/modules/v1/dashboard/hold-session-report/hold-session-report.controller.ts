import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { HoldSessionReportService } from './hold-session-report.service';
import { NextFunction, Response } from 'express';

const holdSessionReportService = new HoldSessionReportService();

export class HoldSessionReportController {
  async getHoldSessionReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await holdSessionReportService.getHoldSessionReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Hold session report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Hold session report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateHoldSessionReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, string | undefined>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await holdSessionReportService.getHoldSessionReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `hold-session-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await holdSessionReportService.generateHoldSessionReportExcel(res, rows.data, {
        title: 'Hold Session Report',
        userId: query['user_id'],
        terminalId: query['terminal_id'],
        search: query['search'],
        fromDate: query['created_at_min'],
        toDate: query['created_at_max'],
      });
    } catch (error) {
      next(error);
    }
  }
}
