import { addDays, endOfDay, format, startOfDay, subDays } from 'date-fns';
import { Prisma } from '@prisma/client';
import { ListingTableHeaderItem, ReportDateRange } from './sales-performance-report.types';

export type CalendarDayRange = {
  key: string;
  start: Date;
  end: Date;
};

export function buildCalendarDayRanges(rangeStart: Date, rangeEnd: Date): CalendarDayRange[] {
  const ranges: CalendarDayRange[] = [];
  let current = startOfDay(rangeStart);
  const end = startOfDay(rangeEnd);

  while (current <= end) {
    ranges.push({
      key: `day_${format(current, 'dd_MMM').toLowerCase()}`,
      start: startOfDay(current),
      end: endOfDay(current),
    });
    current = addDays(current, 1);
  }

  return ranges;
}

export const SALES_PERFORMANCE_REPORT_COLORS = {
  tickets: '#fce4d6',
  ticketsPercent: '#fff2cc',
  dailyTrend: '#e2efda',
  headerOnly: '#d9e1f2',
  performanceWiseHeader: '#595959',
  performanceWiseHeaderFont: '#ffffff',
} as const;

type TicketColumnOptions = {
  includeForecast?: boolean;
  includeBreakEven?: boolean;
};

function buildLeadingHeaders(): ListingTableHeaderItem[] {
  return [
    { key: 'show_name', title: 'Show Name', sortable: false },
    { key: 'dates', title: 'Dates', sortable: false },
    { key: 'days_to_live', title: 'Days to Live', sortable: false },
    { key: 'no_of_shows', title: 'No. of Shows', sortable: false },
  ];
}

function buildProductTableHeaders(
  today: Date,
  options: TicketColumnOptions,
  extras: ListingTableHeaderItem[] = [],
): ListingTableHeaderItem[] {
  return [
    ...buildLeadingHeaders(),
    buildTicketsSection(options),
    buildTicketsPercentSection(options),
    buildDailyTrendSection(today),
    ...extras,
  ];
}

function buildDailyTrendHeaders(today: Date): ListingTableHeaderItem[] {
  return [2, 1, 0].map((offset) => {
    const date = subDays(today, offset);
    return {
      key: `day_${format(date, 'dd_MMM').toLowerCase()}`,
      title: format(date, 'dd-MMM'),
      sortable: false,
      color: SALES_PERFORMANCE_REPORT_COLORS.dailyTrend,
      row_color: SALES_PERFORMANCE_REPORT_COLORS.dailyTrend,
    };
  });
}

function buildTicketHeaders(options: TicketColumnOptions = {}): ListingTableHeaderItem[] {
  const { includeForecast = false, includeBreakEven = false } = options;
  const children: ListingTableHeaderItem[] = [
    {
      key: 'maximum_capacity',
      title: 'Maximum Capacity',
      sortable: false,
      color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
      row_color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
    },
  ];

  if (includeForecast) {
    children.push({
      key: 'forecast',
      title: 'Forecast',
      sortable: false,
      color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
      row_color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
    });
  }

  if (includeBreakEven) {
    children.push({
      key: 'break_even',
      title: 'Break-Even',
      sortable: false,
      color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
      row_color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
    });
  }

  children.push({
    key: 'actual_excl_comps',
    title: 'Actual (excl. comps)',
    sortable: false,
    color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
    row_color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
  });

  return children;
}

function buildTicketPercentHeaders(options: TicketColumnOptions = {}): ListingTableHeaderItem[] {
  const { includeForecast = false, includeBreakEven = false } = options;
  const children: ListingTableHeaderItem[] = [];

  if (includeForecast) {
    children.push({
      key: 'forecast_percentage',
      title: 'Forecast %',
      sortable: false,
      color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
      row_color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
    });
  }

  if (includeBreakEven) {
    children.push({
      key: 'break_even_percentage',
      title: 'Break-Even %',
      sortable: false,
      color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
      row_color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
    });
  }

  children.push({
    key: 'actual_excl_comps_percentage',
    title: 'Actual (excl. comps) %',
    sortable: false,
    color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
    row_color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
  });

  return children;
}

function buildChannelHeaders(): ListingTableHeaderItem[] {
  return [
    { key: 'comp_till_date', title: 'Comp. Till Date', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
    { key: 'box_office', title: 'Box Office', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
    { key: 'do_website', title: 'DO Website', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
    { key: 'reseller', title: 'Reseller', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
  ];
}

function buildProfitHeaders(): ListingTableHeaderItem[] {
  return [
    { key: 'programming_profit', title: 'Programming Profit', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
    { key: 'fnb_profit', title: 'F&B Profit', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
    { key: 'total_profit', title: 'Total Profit**', sortable: false, color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly },
  ];
}

function buildTicketsSection(options: TicketColumnOptions): ListingTableHeaderItem {
  return {
    title: 'Tickets',
    color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
    row_color: SALES_PERFORMANCE_REPORT_COLORS.tickets,
    children: buildTicketHeaders(options),
  };
}

function buildTicketsPercentSection(options: TicketColumnOptions): ListingTableHeaderItem {
  return {
    title: 'Tickets %',
    color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
    row_color: SALES_PERFORMANCE_REPORT_COLORS.ticketsPercent,
    children: buildTicketPercentHeaders(options),
  };
}

function buildDailyTrendSection(today: Date): ListingTableHeaderItem {
  return {
    title: 'Daily Trend',
    color: SALES_PERFORMANCE_REPORT_COLORS.dailyTrend,
    row_color: SALES_PERFORMANCE_REPORT_COLORS.dailyTrend,
    children: buildDailyTrendHeaders(today),
  };
}

export type SalesPerformanceReportDefinition = {
  id: string;
  name: string;
  excelSheetName: string;
  rowLayout: 'product' | 'performance_wise' | 'category_wise';
  includeSerialNo: boolean;
  includeExcelTotalRow: boolean;
  includeProfit: boolean;
  includeAvgDailyTargets: boolean;
  extraProductWhere: Prisma.productWhereInput;
  buildTableHeader: (dateRange: ReportDateRange) => ListingTableHeaderItem[];
  getExcelTotalRowLabel: (year: number) => string;
};

function buildPerformanceWiseHeaders(): ListingTableHeaderItem[] {
  return [
    { key: 'product', title: 'Product', sortable: false },
    { key: 'show_time', title: 'Show Time', sortable: false },
    { key: 'seats', title: 'Seats', sortable: false },
    { key: 'occupancy', title: 'Occupancy', sortable: false },
    { key: 'cumulative_occupancy', title: 'Cumulative Occupancy', sortable: false },
  ];
}

export function buildLastSevenDayHeaders(today: Date): ListingTableHeaderItem[] {
  return [6, 5, 4, 3, 2, 1, 0].map((offset) => {
    const date = subDays(today, offset);
    return {
      key: `day_${format(date, 'dd_MMM').toLowerCase()}`,
      title: format(date, 'dd-MMM'),
      sortable: false,
    };
  });
}

function buildDayRangeHeaders(rangeStart: Date, rangeEnd: Date): ListingTableHeaderItem[] {
  return buildCalendarDayRanges(rangeStart, rangeEnd).map((range) => ({
    key: range.key,
    title: format(range.start, 'dd-MMM'),
    sortable: false,
  }));
}

function buildCategoryWiseHeaders(dateRange: ReportDateRange): ListingTableHeaderItem[] {
  const dayHeaders = dateRange.isCustomRange
    ? buildDayRangeHeaders(dateRange.rangeStart, dateRange.rangeEnd)
    : buildLastSevenDayHeaders(dateRange.asOfDate);

  return [
    { key: 'event', title: 'Event', sortable: false },
    { key: 'product_variant', title: 'Product Variant', sortable: false },
    ...dayHeaders,
    { key: 'total', title: 'Total', sortable: false },
  ];
}

export const SALES_PERFORMANCE_REPORTS = {
  dsr: {
    id: 'dsr',
    name: 'Daily Sales Report',
    excelSheetName: 'Daily Sales Report',
    rowLayout: 'product',
    includeSerialNo: true,
    includeExcelTotalRow: true,
    includeProfit: true,
    includeAvgDailyTargets: true,
    extraProductWhere: {},
    getExcelTotalRowLabel(year: number) {
      return `Total Live Shows ${year}`;
    },
    buildTableHeader(dateRange: ReportDateRange) {
      return buildProductTableHeaders(dateRange.asOfDate, { includeForecast: true, includeBreakEven: true }, [
        {
          key: 'avg_daily_to_achieve_forecast',
          title: 'Average daily to be sold to achieve Forecast',
          sortable: false,
          color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly,
        },
        {
          key: 'avg_daily_to_achieve_break_even',
          title: 'Average daily to be sold to achieve Break-even',
          sortable: false,
          color: SALES_PERFORMANCE_REPORT_COLORS.headerOnly,
        },
        ...buildChannelHeaders(),
        ...buildProfitHeaders(),
      ]);
    },
  },

  DOPSS: {
    id: 'DOPSS',
    name: 'DO Presented Studio Shows',
    excelSheetName: 'DO Presented Studio Shows',
    rowLayout: 'product',
    includeSerialNo: true,
    includeExcelTotalRow: true,
    includeProfit: false,
    includeAvgDailyTargets: false,
    extraProductWhere: {},
    getExcelTotalRowLabel(year: number) {
      return `Total ${year} Shows`;
    },
    buildTableHeader(dateRange: ReportDateRange) {
      return buildProductTableHeaders(
        dateRange.asOfDate,
        { includeForecast: true, includeBreakEven: false },
        buildChannelHeaders(),
      );
    },
  },

  venue_hire_show: {
    id: 'venue_hire_show',
    name: 'Venue Hire Show',
    excelSheetName: 'Venue Hire Show',
    rowLayout: 'product',
    includeSerialNo: true,
    includeExcelTotalRow: true,
    includeProfit: false,
    includeAvgDailyTargets: false,
    extraProductWhere: {},
    getExcelTotalRowLabel(year: number) {
      return `Total ${year} Shows`;
    },
    buildTableHeader(dateRange: ReportDateRange) {
      return buildProductTableHeaders(
        dateRange.asOfDate,
        { includeForecast: false, includeBreakEven: false },
        buildChannelHeaders(),
      );
    },
  },

  do_presented_auditorium_performance: {
    id: 'do_presented_auditorium_performance',
    name: 'DO Presented Auditorium Shows (Performance Wise)',
    excelSheetName: 'DO Auditorium Performance',
    rowLayout: 'performance_wise',
    includeSerialNo: false,
    includeExcelTotalRow: false,
    includeProfit: false,
    includeAvgDailyTargets: false,
    extraProductWhere: {},
    getExcelTotalRowLabel(year: number) {
      return `Total ${year} Shows`;
    },
    buildTableHeader(_dateRange: ReportDateRange) {
      return buildPerformanceWiseHeaders();
    },
  },

  do_presented_auditorium_category: {
    id: 'do_presented_auditorium_category',
    name: 'DO Presented Auditorium Shows (Category Wise)',
    excelSheetName: 'DO Auditorium Category',
    rowLayout: 'category_wise',
    includeSerialNo: false,
    includeExcelTotalRow: false,
    includeProfit: false,
    includeAvgDailyTargets: false,
    extraProductWhere: {},
    getExcelTotalRowLabel(year: number) {
      return `Total ${year} Shows`;
    },
    buildTableHeader(dateRange: ReportDateRange) {
      return buildCategoryWiseHeaders(dateRange);
    },
  },
} as const satisfies Record<string, SalesPerformanceReportDefinition>;

export type SalesPerformanceReportType = keyof typeof SALES_PERFORMANCE_REPORTS;

export const SALES_PERFORMANCE_REPORT_OPTIONS = Object.values(SALES_PERFORMANCE_REPORTS).map(
  (report) => ({ id: report.id, name: report.name }),
);
