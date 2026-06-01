import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { TransactionReportService } from '../transaction-report-opera/transaction-report-opera.service';
import { NextFunction, Response } from 'express';

const transactionReportService = new TransactionReportService({
  eventReportFilters: true,
  dateRangeField: 'payment_date',
  fixedWhereConditions: [{ product_type: 'EVENT' }],
  showCashierFilter: false,
  showPaymentModeFilter: false,
  pageHeaderKey: 'transaction-report-event',
  pageHeaderTitle: 'Event Transactions',
  excelTitle: 'Event Transactions',
});

export class TransactionReportEventController {
  async getTransactionReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await transactionReportService.getTransactionReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Event transaction report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Event transaction report fetched successfully',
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
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await transactionReportService.getTransactionReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `transaction-report-event-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await transactionReportService.generateTransactionReportExcel(res, rows.data, {
        title: 'Event Transactions',
        productId: query['product_id'] != null ? String(query['product_id']) : undefined,
        scheduleId: query['schedule_id'] != null ? String(query['schedule_id']) : undefined,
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
