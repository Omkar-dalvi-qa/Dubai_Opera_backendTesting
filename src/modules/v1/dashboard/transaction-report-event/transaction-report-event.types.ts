export type {
  TransactionReportQuery,
  TransactionReportRow,
} from '../transaction-report-opera/transaction-report-opera.types';

export type TransactionReportEventQuery =
  import('../transaction-report-opera/transaction-report-opera.types').TransactionReportQuery & {
    /** Event product id or comma-separated ids */
    product_id?: number | string;
    /** Schedule id or comma-separated ids */
    schedule_id?: number | string;
  };
