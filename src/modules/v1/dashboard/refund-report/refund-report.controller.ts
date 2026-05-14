import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { RefundReportService } from './refund-report.service';
import { NextFunction, Response } from 'express';

const refundReportService = new RefundReportService();

export class RefundReportController {
  async getRefundReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await refundReportService.getRefundReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Refund report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Refund report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateRefundReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await refundReportService.getRefundReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `refund-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await refundReportService.generateRefundReportExcel(res, rows.data, {
        title: 'Refund Report',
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
