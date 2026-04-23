import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { DETReportService } from './det-report.service';
import { NextFunction, Response } from 'express';

const detReportService = new DETReportService();

export class DETReportController {
  async getDETReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await detReportService.getBankReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Bank report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Bank report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateDETReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await detReportService.getBankReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `det-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await detReportService.generateBankReportExcel(res, rows.data, {
        title: 'Bank Report',
        detStatus: query['det_status'] ? String(query['det_status']) : undefined,
        businessUnitId: query['business_unit_id'] ? Number(query['business_unit_id']) : undefined,
        userId: query['user_id'] ? Number(query['user_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      });
    } catch (error) {
      next(error);
    }
  }
}
