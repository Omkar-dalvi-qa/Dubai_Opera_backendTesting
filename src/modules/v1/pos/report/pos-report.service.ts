import { AddonReportService } from '@/modules/v1/dashboard/addon-report/addon-report.service';
import { TransactionReportService } from '@/modules/v1/dashboard/transaction-report-opera/transaction-report-opera.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { AddonReportQuery } from '@/modules/v1/dashboard/addon-report/addon-report.types';
import { TransactionReportQuery } from '@/modules/v1/dashboard/transaction-report-opera/transaction-report-opera.types';

const dailyPosTransactionService = new TransactionReportService({
  fixedWhereConditions: [
    { booking_status: 'CONVERTED' },
    { payment_status: 'PAID' },
    { sale_channel_code: 'POS' },
  ],
  showPaymentStatusFilter: false,
  showSaleChannelFilter: false,
  pageHeaderKey: 'pos-daily-transactions',
  pageHeaderTitle: 'Daily Transaction Report',
  excelTitle: 'Daily Transaction Report (POS)',
});

const ticketScannedPosService = new TransactionReportService({
  fixedWhereConditions: [
    { booking_status: 'CONVERTED' },
    { payment_status: 'PAID' },
    { sale_channel_code: 'POS' },
    { is_redeemed: true },
  ],
  includeStatusReasons: ['Used'],
  showPaymentStatusFilter: false,
  showSaleChannelFilter: false,
  pageHeaderKey: 'pos-ticket-scanned',
  pageHeaderTitle: 'Ticket Scanned Report',
  excelTitle: 'Ticket Scanned Report (POS)',
});

const addonReportService = new AddonReportService();

export class PosReportService {
  async getDailyTransactions(
    query: TransactionReportQuery,
    user: AuthenticatedRequest['user'],
  ) {
    return dailyPosTransactionService.getTransactionReport(query, user);
  }

  async generateDailyTransactionsExcel(
    stream: NodeJS.WritableStream,
    query: Record<string, unknown>,
    user: AuthenticatedRequest['user'],
  ) {
    const queryWithoutPagination = { ...query, is_all: 'true' };
    const { rows } = await dailyPosTransactionService.getTransactionReport(
      queryWithoutPagination as TransactionReportQuery,
      user,
    );

    await dailyPosTransactionService.generateTransactionReportExcel(
      stream,
      rows.data,
      {
        title: 'Daily Transaction Report (POS)',
        userId: query['user_id'] != null ? String(query['user_id']) : undefined,
        paymentModeId:
          query['payment_mode_id'] != null ? String(query['payment_mode_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      },
    );
  }

  async getTicketScanned(
    query: TransactionReportQuery,
    user: AuthenticatedRequest['user'],
  ) {
    return ticketScannedPosService.getTransactionReport(query, user);
  }

  async generateTicketScannedExcel(
    stream: NodeJS.WritableStream,
    query: Record<string, unknown>,
    user: AuthenticatedRequest['user'],
  ) {
    const queryWithoutPagination = { ...query, is_all: 'true' };
    const { rows } = await ticketScannedPosService.getTransactionReport(
      queryWithoutPagination as TransactionReportQuery,
      user,
    );

    await ticketScannedPosService.generateTransactionReportExcel(
      stream,
      rows.data,
      {
        title: 'Ticket Scanned Report (POS)',
        userId: query['user_id'] != null ? String(query['user_id']) : undefined,
        paymentModeId:
          query['payment_mode_id'] != null ? String(query['payment_mode_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      },
    );
  }

  async getAddonTransactions(
    query: AddonReportQuery,
    user: AuthenticatedRequest['user'],
  ) {
    return addonReportService.getAddonReport(query, user, { posOnly: true });
  }

  async generateAddonTransactionsExcel(
    stream: NodeJS.WritableStream,
    query: Record<string, unknown>,
    user: AuthenticatedRequest['user'],
  ) {
    const queryWithoutPagination = { ...query, is_all: 'true' };
    const { rows } = await addonReportService.getAddonReport(
      queryWithoutPagination as AddonReportQuery,
      user,
      { posOnly: true },
    );

    await addonReportService.generateAddonReportExcel(stream, rows.data, {
      title: 'Addons Transactions Report (POS)',
      businessUnitId:
        query['business_unit_id'] != null ? Number(query['business_unit_id']) : undefined,
      userId: query['user_id'] != null ? Number(query['user_id']) : undefined,
      search: query['search'] as string,
      fromDate: query['created_at_min'] as string,
      toDate: query['created_at_max'] as string,
    });
  }
}
