import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { VoucherReportService } from './voucher-report.service';
import { NextFunction, Response } from 'express';
import { VoucherReportQuery } from './voucher-report.types';

const voucherReportService = new VoucherReportService();

export class VoucherReportController {
  async getVoucherReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;

    try {
      const { rows, total } = await voucherReportService.getVoucherReport(
        req.query as VoucherReportQuery,
        req.user,
      );

      const isAll = String(is_all) === 'true';

      if (isAll) {
        res.success(rows, 'Voucher report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Voucher report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateVoucherReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as VoucherReportQuery;

      // force full data (no pagination)
      const queryWithoutPagination = { ...query, is_all: 'true' };

      const { rows } = await voucherReportService.getVoucherReport(
        queryWithoutPagination,
        req.user,
      );

      const filename = `voucher-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await voucherReportService.generateVoucherReportExcel(res, rows.data, {
        title: 'Voucher Report',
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

export default VoucherReportController;