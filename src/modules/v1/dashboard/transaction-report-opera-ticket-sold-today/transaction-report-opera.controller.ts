import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { TransactionReportService } from '../transaction-report-opera/transaction-report-opera.service';
import { NextFunction, Response } from 'express';

const transactionReportService = new TransactionReportService({
  dateRangeField: 'payment_date',
  showDateRangeFilter: false,
  fixedWhereConditions: [
    { booking_status: 'CONVERTED' },
    { payment_status: 'PAID' },
    { payment_date: { not: null } },
  ],
  pageHeaderKey: 'ticket-sold-today',
  pageHeaderTitle: 'Tickets Sold Today',
  excelTitle: 'Tickets Sold Today',
});

/** Default listing range to today (UTC) when the client omits date-range query params. */
function withTodayPaymentDateRange(
  query: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...query };
  const hasMin =
    result['created_at_min'] !== undefined &&
    result['created_at_min'] !== null &&
    String(result['created_at_min']).trim() !== '';
  const hasMax =
    result['created_at_max'] !== undefined &&
    result['created_at_max'] !== null &&
    String(result['created_at_max']).trim() !== '';

  if (!hasMin || !hasMax) {
    const now = new Date();
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setUTCHours(23, 59, 59, 999);
    if (!hasMin) result['created_at_min'] = start.toISOString();
    if (!hasMax) result['created_at_max'] = end.toISOString();
  }

  return result;
}

export class TransactionReportOperaTicketSoldTodayController {
  async getTransactionReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const query = withTodayPaymentDateRange(
        req.query as Record<string, unknown>,
      );
      const { rows, total } = await transactionReportService.getTransactionReport(
        query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Transaction report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Transaction report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateTransactionReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = withTodayPaymentDateRange({
        ...(req.query as Record<string, unknown>),
        is_all: 'true',
      });
      const { rows } = await transactionReportService.getTransactionReport(
        query as any,
        req.user,
      );

      const filename = `ticket-sold-today-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await transactionReportService.generateTransactionReportExcel(res, rows.data, {
        title: 'Tickets Sold Today',
        userId: query['user_id'] != null ? String(query['user_id']) : undefined,
        paymentModeId:
          query['payment_mode_id'] != null ? String(query['payment_mode_id']) : undefined,
        saleChannelId:
          query['sale_channel_id'] != null ? String(query['sale_channel_id']) : undefined,
        externalDistributorId:
          query['external_distributor_id'] != null
            ? String(query['external_distributor_id'])
            : undefined,
        paymentStatus:
          query['payment_status'] != null ? String(query['payment_status']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      });
    } catch (error) {
      next(error);
    }
  }
}
