export type { SalesPerformanceReportType } from './sales-performance-report.config';

export type ReportDateRange = {
  rangeStart: Date;
  rangeEnd: Date;
  asOfDate: Date;
  isCustomRange: boolean;
};

export type SalesPerformanceReportQuery = {
  search?: string;
  limit?: number;
  is_all?: string;
  page?: number;
  report_type?: import('./sales-performance-report.config').SalesPerformanceReportType;
  created_at_min?: string | Date;
  created_at_max?: string | Date;
};

export type SalesPerformanceReportRow = {
  serial_no?: number | string;
  show_name: string;
  dates: string;
  days_to_live: number | string;
  no_of_shows: number | string;
  maximum_capacity?: number | string;
  forecast?: number | string;
  break_even?: number | string;
  actual_excl_comps?: number | string;
  forecast_percentage?: number | string;
  break_even_percentage?: number | string;
  actual_excl_comps_percentage?: number | string;
  avg_daily_to_achieve_forecast?: number | string;
  avg_daily_to_achieve_break_even?: number | string;
  comp_till_date?: number | string;
  box_office?: number | string;
  do_website?: number | string;
  reseller?: number | string;
  programming_profit?: number | string;
  fnb_profit?: number | string;
  total_profit?: number | string;
  total_profit_as_per_approved_pcar?: number | string;
  vs_pcar_total_profit?: number | string;
  [key: string]: string | number | undefined;
};

export type SalesPerformancePerformanceWiseRow = {
  product: string;
  show_time: string;
  seats: number | string;
  occupancy: number | string;
  cumulative_occupancy: number | string;
  row_type: 'detail' | 'total';
};

export type SalesPerformanceCategoryWiseRow = {
  event: string;
  product_variant: string;
  total: number | string;
  [key: string]: string | number | undefined;
};

export type SalesPerformanceReportDataRow =
  | SalesPerformanceReportRow
  | SalesPerformancePerformanceWiseRow
  | SalesPerformanceCategoryWiseRow;

export type ListingTableHeaderItem = {
  key?: string;
  title: string;
  sortable?: boolean;
  color?: string;
  row_color?: string;
  children?: ListingTableHeaderItem[];
};
