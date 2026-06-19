import { prisma } from '@/config/prisma';
import { differenceInCalendarDays, endOfDay, endOfYear, format, startOfDay, startOfYear, subDays } from 'date-fns';
import { isBusinessUnitUser } from '@/utils/commonFunctions';
import { UserDataScope } from '@/types';
import { Prisma, product_type } from '@prisma/client';
import { buildCalendarDayRanges, SalesPerformanceReportDefinition } from './sales-performance-report.config';
import { ListingTableHeaderItem, ReportDateRange, SalesPerformanceReportQuery, SalesPerformanceReportRow, SalesPerformancePerformanceWiseRow, SalesPerformanceCategoryWiseRow } from './sales-performance-report.types';

type ProductScheduleSummary = {
  upcomingScheduleDate: Date | null;
  lastScheduleDate: Date | null;
  showCount: number;
};

type ChannelSales = {
  pos: number;
  doWebsite: number;
  reseller: number;
  total: number;
};

type BookingMetrics = {
  actualExclCompsMap: Map<number, number>;
  compMap: Map<number, number>;
  channelMap: Map<number, ChannelSales>;
  dailyTrendMap: Map<number, Record<string, number>>;
  programmingProfitMap: Map<number, number>;
};

type ProductSalesTargets = {
  forecast_capacity: number | null;
  breakeven_capacity: number | null;
};

function calcPercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

function formatMoney(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function formatAvgDaily(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (Number.isInteger(rounded)) {
    return formatCount(rounded);
  }
  return rounded.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function calcAvgDailyToAchieve(
  target: number,
  sold: number,
  daysToLive: number | '',
): string {
  if (target <= 0 || daysToLive === '' || daysToLive < 0) {
    return '';
  }

  const remaining = target - sold;
  if (remaining <= 0) {
    return '0';
  }

  const sellingDays = daysToLive === 0 ? 1 : daysToLive;
  return formatAvgDaily(remaining / sellingDays);
}

export function resolveReportDateRange(
  query: SalesPerformanceReportQuery,
  today = new Date(),
): ReportDateRange {
  const minRaw = query.created_at_min;
  const maxRaw = query.created_at_max;
  const hasMin = minRaw != null && String(minRaw).trim() !== '';
  const hasMax = maxRaw != null && String(maxRaw).trim() !== '';
  const isCustomRange = hasMin || hasMax;

  let rangeStart = hasMin
    ? startOfDay(new Date(minRaw as string | Date))
    : startOfYear(today);
  let rangeEnd = hasMax
    ? endOfDay(new Date(maxRaw as string | Date))
    : endOfDay(today);

  if (Number.isNaN(rangeStart.getTime())) {
    rangeStart = startOfYear(today);
  }
  if (Number.isNaN(rangeEnd.getTime())) {
    rangeEnd = endOfDay(today);
  }
  if (rangeStart > rangeEnd) {
    const swappedStart = startOfDay(rangeEnd);
    const swappedEnd = endOfDay(rangeStart);
    rangeStart = swappedStart;
    rangeEnd = swappedEnd;
  }

  return {
    rangeStart,
    rangeEnd,
    asOfDate: rangeEnd,
    isCustomRange,
  };
}

function getReportYearScheduleRange(today: Date) {
  const start = startOfYear(today);
  const end = endOfYear(today);
  return { start, end };
}

function buildScheduleDateFilter(today: Date): Prisma.scheduleWhereInput {
  const scheduleBounds = getReportYearScheduleRange(today);

  return {
    is_deleted: false,
    is_active: true,
    start_datetime: {
      gte: scheduleBounds.start,
      lte: scheduleBounds.end,
    },
  };
}

export function buildProductWhere(
  dataScope: UserDataScope,
  search: string,
  report: SalesPerformanceReportDefinition,
  today: Date,
): Prisma.productWhereInput {
  const { organization, business_unit } = dataScope;
  const conditions: Prisma.productWhereInput[] = [
    { organization_id: organization },
    { product_type: product_type.EVENT },
    { is_deleted: false },
    report.extraProductWhere,
    {
      schedules: {
        some: buildScheduleDateFilter(today),
      },
    },
  ];

  if (isBusinessUnitUser(dataScope)) {
    conditions.push({ business_unit_id: { in: business_unit } });
  }

  if (search.trim()) {
    conditions.push({ name: { contains: search.trim() } });
  }

  return { AND: conditions };
}

function buildBookingWhere(
  dataScope: UserDataScope,
  productIds: number[],
  dateRange: ReportDateRange,
): Prisma.booking_recordWhereInput {
  const { organization, business_unit } = dataScope;
  const conditions: Prisma.booking_recordWhereInput[] = [
    { organization_id: organization },
    { product_id: { in: productIds } },
    { is_deleted: false },
    { booking_status: 'CONVERTED' },
    { booking_date: { gte: dateRange.rangeStart, lte: dateRange.rangeEnd } },
  ];

  if (isBusinessUnitUser(dataScope)) {
    conditions.push({ product_business_unit_id: { in: business_unit } });
  }

  return { AND: conditions };
}

async function fetchProductScheduleSummaries(
  productIds: number[],
  dateRange: ReportDateRange,
  today: Date,
): Promise<Map<number, ProductScheduleSummary>> {
  const asOfStart = startOfDay(dateRange.asOfDate);

  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: productIds },
      ...buildScheduleDateFilter(today),
    },
    select: {
      id: true,
      product_id: true,
      start_datetime: true,
    },
  });

  const map = new Map<number, ProductScheduleSummary>();

  for (const schedule of schedules) {
    const existing = map.get(schedule.product_id) ?? {
      upcomingScheduleDate: null,
      lastScheduleDate: null,
      showCount: 0,
    };
    existing.showCount += 1;

    if (schedule.start_datetime) {
      if (
        !existing.lastScheduleDate
        || schedule.start_datetime > existing.lastScheduleDate
      ) {
        existing.lastScheduleDate = schedule.start_datetime;
      }

      if (schedule.start_datetime >= asOfStart) {
        if (
          !existing.upcomingScheduleDate
          || schedule.start_datetime < existing.upcomingScheduleDate
        ) {
          existing.upcomingScheduleDate = schedule.start_datetime;
        }
      }
    }

    map.set(schedule.product_id, existing);
  }

  return map;
}

async function fetchMaximumCapacities(
  products: { id: number; default_layout_id: number | null }[],
): Promise<Map<number, number>> {
  const layoutIds = [
    ...new Set(
      products
        .map((product) => product.default_layout_id)
        .filter((layoutId): layoutId is number => layoutId != null),
    ),
  ];

  if (!layoutIds.length) {
    return new Map();
  }

  const capacities = await prisma.screen_layout_capacity.groupBy({
    by: ['screen_layout_id'],
    where: {
      screen_layout_id: { in: layoutIds },
      schedule_id: null,
      is_deleted: false,
      is_active: true,
    },
    _sum: { capacity: true },
  });

  const capacityByLayout = new Map<number, number>();
  for (const row of capacities) {
    capacityByLayout.set(row.screen_layout_id, Number(row._sum.capacity ?? 0));
  }

  const capacityByProduct = new Map<number, number>();
  for (const product of products) {
    if (!product.default_layout_id) continue;
    capacityByProduct.set(
      product.id,
      capacityByLayout.get(product.default_layout_id) ?? 0,
    );
  }

  return capacityByProduct;
}

async function fetchBookingMetrics(
  bookingWhere: Prisma.booking_recordWhereInput,
  asOfDate: Date,
  trackProfit: boolean,
): Promise<BookingMetrics> {
  const actualExclCompsMap = new Map<number, number>();
  const compMap = new Map<number, number>();
  const channelMap = new Map<number, ChannelSales>();
  const dailyTrendMap = new Map<number, Record<string, number>>();
  const programmingProfitMap = new Map<number, number>();

  const trendReference = startOfDay(asOfDate);
  const trendRanges = [2, 1, 0].map((offset) => {
    const date = subDays(trendReference, offset);
    return {
      key: `day_${format(date, 'dd_MMM').toLowerCase()}`,
      start: startOfDay(date),
      end: endOfDay(date),
    };
  });

  const records = await prisma.booking_record.findMany({
    where: bookingWhere,
    select: {
      product_id: true,
      quantity: true,
      payment_mode_code: true,
      sale_channel_code: true,
      external_distributor_id: true,
      booking_date: true,
      total_price: true,
      addon_amount: true,
    },
  });

  for (const record of records) {
    const productId = record.product_id;
    const qty = Number(record.quantity ?? 0);
    const isComp = record.payment_mode_code === 'COMPLIMENTARY';

    if (isComp) {
      compMap.set(productId, (compMap.get(productId) ?? 0) + qty);
    } else {
      actualExclCompsMap.set(productId, (actualExclCompsMap.get(productId) ?? 0) + qty);
    }

    const channel = channelMap.get(productId) ?? { pos: 0, doWebsite: 0, reseller: 0, total: 0 };
    channel.total += qty;

    if (record.sale_channel_code === 'POS') {
      channel.pos += qty;
    } else if (record.sale_channel_code === 'THIRD_PARTY') {
      if (record.external_distributor_id === 1) {
        channel.doWebsite += qty;
      } else {
        channel.reseller += qty;
      }
    }

    channelMap.set(productId, channel);

    if (trackProfit) {
      const ticketRevenue = Number(record.total_price ?? 0) - Number(record.addon_amount ?? 0);
      programmingProfitMap.set(productId, (programmingProfitMap.get(productId) ?? 0) + ticketRevenue);
    }

    if (record.booking_date) {
      for (const range of trendRanges) {
        if (record.booking_date >= range.start && record.booking_date <= range.end) {
          const productTrend = dailyTrendMap.get(productId) ?? {};
          productTrend[range.key] = (productTrend[range.key] ?? 0) + qty;
          dailyTrendMap.set(productId, productTrend);
        }
      }
    }
  }

  return {
    actualExclCompsMap,
    compMap,
    channelMap,
    dailyTrendMap,
    programmingProfitMap,
  };
}

async function fetchFnbProfitMap(
  productIds: number[],
  dateRange: ReportDateRange,
): Promise<Map<number, number>> {
  const rows = await prisma.reservation_item_addons.findMany({
    where: {
      product_id: { in: productIds },
      is_deleted: false,
      addon: { addon_type: 'FNB' },
      reservation: {
        status: 'CONVERTED',
        is_deleted: false,
        created_at: { gte: dateRange.rangeStart, lte: dateRange.rangeEnd },
      },
    },
    select: {
      product_id: true,
      total_price: true,
    },
  });

  const map = new Map<number, number>();
  for (const row of rows) {
    map.set(row.product_id, (map.get(row.product_id) ?? 0) + Number(row.total_price ?? 0));
  }

  return map;
}

function mapProductToRow(
  product: { id: number; name: string; default_layout_id: number | null } & ProductSalesTargets,
  context: {
    asOfDate: Date;
    report: SalesPerformanceReportDefinition;
    dailyTrendHeaders: ListingTableHeaderItem[];
    scheduleMap: Map<number, ProductScheduleSummary>;
    capacityMap: Map<number, number>;
    bookingMetrics: BookingMetrics;
    fnbProfitMap: Map<number, number>;
  },
): SalesPerformanceReportRow {
  const {
    asOfDate,
    report,
    dailyTrendHeaders,
    scheduleMap,
    capacityMap,
    bookingMetrics,
    fnbProfitMap,
  } = context;

  const schedule = scheduleMap.get(product.id);
  const upcomingScheduleDate = schedule?.upcomingScheduleDate ?? null;
  const lastScheduleDate = schedule?.lastScheduleDate ?? null;
  const showCount = schedule?.showCount ?? 0;
  const daysToLive = upcomingScheduleDate
    ? differenceInCalendarDays(startOfDay(upcomingScheduleDate), startOfDay(asOfDate))
    : '';
  const daysTillLastSchedule = lastScheduleDate
    ? differenceInCalendarDays(startOfDay(lastScheduleDate), startOfDay(asOfDate))
    : '';

  const channel = bookingMetrics.channelMap.get(product.id) ?? {
    pos: 0,
    doWebsite: 0,
    reseller: 0,
    total: 0,
  };

  const dailyTrend = bookingMetrics.dailyTrendMap.get(product.id) ?? {};
  const dailyTrendFields = Object.fromEntries(
    dailyTrendHeaders.map((header) => {
      const count = dailyTrend[header.key as string] ?? 0;
      return [header.key as string, count > 0 ? formatCount(count) : ''];
    }),
  );

  const layoutCapacity = capacityMap.get(product.id) ?? 0;
  const maximumCapacity = layoutCapacity * showCount;
  const actualExclComps = bookingMetrics.actualExclCompsMap.get(product.id) ?? 0;
  const forecastCapacity = product.forecast_capacity ?? 0;
  const breakevenCapacity = product.breakeven_capacity ?? 0;

  const row: SalesPerformanceReportRow = {
    show_name: product.name,
    dates: upcomingScheduleDate ? format(upcomingScheduleDate, 'dd-MMM-yy') : '',
    days_to_live: daysToLive === '' ? '' : formatCount(Math.max(0, daysToLive)),
    no_of_shows: formatCount(schedule?.showCount ?? 0),
    maximum_capacity: formatCount(maximumCapacity),
    forecast: forecastCapacity > 0 ? formatCount(forecastCapacity) : '',
    break_even: breakevenCapacity > 0 ? formatCount(breakevenCapacity) : '',
    actual_excl_comps: formatCount(actualExclComps),
    forecast_percentage: maximumCapacity > 0 && forecastCapacity > 0
      ? formatPercent(calcPercent(forecastCapacity, maximumCapacity))
      : '',
    break_even_percentage: maximumCapacity > 0 && breakevenCapacity > 0
      ? formatPercent(calcPercent(breakevenCapacity, maximumCapacity))
      : '',
    actual_excl_comps_percentage: maximumCapacity > 0
      ? formatPercent(calcPercent(actualExclComps, maximumCapacity))
      : '',
    comp_till_date: formatCount(bookingMetrics.compMap.get(product.id) ?? 0),
    box_office: formatPercent(calcPercent(channel.pos, channel.total)),
    do_website: formatPercent(calcPercent(channel.doWebsite, channel.total)),
    reseller: formatPercent(calcPercent(channel.reseller, channel.total)),
    ...dailyTrendFields,
  };

  if (report.includeAvgDailyTargets) {
    row.avg_daily_to_achieve_forecast = calcAvgDailyToAchieve(
      forecastCapacity,
      actualExclComps,
      daysTillLastSchedule,
    );
    row.avg_daily_to_achieve_break_even = calcAvgDailyToAchieve(
      breakevenCapacity,
      actualExclComps,
      daysTillLastSchedule,
    );
  }

  if (report.includeProfit) {
    const programmingProfit = bookingMetrics.programmingProfitMap.get(product.id) ?? 0;
    const fnbProfit = fnbProfitMap.get(product.id) ?? 0;

    row.programming_profit = formatMoney(programmingProfit);
    row.fnb_profit = formatMoney(fnbProfit);
    row.total_profit = formatMoney(programmingProfit + fnbProfit);
  }

  return row;
}

function formatShowTime(
  startDatetime: Date | null,
  slotStartTime: Date | null,
): string {
  if (!startDatetime) {
    return '';
  }

  const showDateTime = new Date(startDatetime);

  if (slotStartTime) {
    showDateTime.setUTCHours(
      slotStartTime.getUTCHours(),
      slotStartTime.getUTCMinutes(),
      slotStartTime.getUTCSeconds(),
      0,
    );
  }

  return format(showDateTime, 'dd-MMM-yy h:mm a');
}

function buildScheduleBookingWhere(
  dataScope: UserDataScope,
  scheduleIds: number[],
  dateRange: ReportDateRange,
): Prisma.booking_recordWhereInput {
  const { organization, business_unit } = dataScope;
  const conditions: Prisma.booking_recordWhereInput[] = [
    { organization_id: organization },
    { schedule_id: { in: scheduleIds } },
    { is_deleted: false },
    { booking_status: 'CONVERTED' },
    { payment_mode_code: { not: 'COMPLIMENTARY' } },
    { booking_date: { gte: dateRange.rangeStart, lte: dateRange.rangeEnd } },
  ];

  if (isBusinessUnitUser(dataScope)) {
    conditions.push({ product_business_unit_id: { in: business_unit } });
  }

  return { AND: conditions };
}

async function fetchScheduleSeatsSold(
  dataScope: UserDataScope,
  scheduleIds: number[],
  dateRange: ReportDateRange,
): Promise<Map<number, number>> {
  if (!scheduleIds.length) {
    return new Map();
  }

  const records = await prisma.booking_record.findMany({
    where: buildScheduleBookingWhere(dataScope, scheduleIds, dateRange),
    select: {
      schedule_id: true,
      quantity: true,
    },
  });

  const map = new Map<number, number>();
  for (const record of records) {
    if (record.schedule_id == null) continue;
    const qty = Number(record.quantity ?? 0);
    map.set(record.schedule_id, (map.get(record.schedule_id) ?? 0) + qty);
  }

  return map;
}

function mapProductPerformancesToRows(
  productName: string,
  schedules: {
    id: number;
    start_datetime: Date | null;
    product_time_slot: {
      time_slot_range: { start_time: Date | null } | null;
    } | null;
  }[],
  seatsSoldMap: Map<number, number>,
  layoutCapacity: number,
  includeProductTotalRow = false,
): SalesPerformancePerformanceWiseRow[] {
  if (!schedules.length) {
    return [];
  }

  let cumulativeSeats = 0;
  let cumulativeCapacity = 0;
  let totalSeats = 0;

  const detailRows: SalesPerformancePerformanceWiseRow[] = schedules.map((schedule) => {
    const seats = seatsSoldMap.get(schedule.id) ?? 0;
    cumulativeSeats += seats;
    cumulativeCapacity += layoutCapacity;
    totalSeats += seats;

    return {
      product: productName,
      show_time: formatShowTime(
        schedule.start_datetime,
        schedule.product_time_slot?.time_slot_range?.start_time ?? null,
      ),
      seats: formatCount(seats),
      occupancy: formatPercent(calcPercent(seats, layoutCapacity)),
      cumulative_occupancy: formatPercent(calcPercent(cumulativeSeats, cumulativeCapacity)),
      row_type: 'detail' as const,
    };
  });

  const totalCapacity = layoutCapacity * schedules.length;
  const groupOccupancy = calcPercent(totalSeats, totalCapacity);

  if (includeProductTotalRow) {
    detailRows.push({
      product: `${productName} Total`,
      show_time: '',
      seats: formatCount(totalSeats),
      occupancy: formatPercent(groupOccupancy),
      cumulative_occupancy: formatPercent(calcPercent(cumulativeSeats, cumulativeCapacity)),
      row_type: 'total' as const,
    });
  }

  return detailRows;
}

export async function fetchPerformanceWiseReportRows(
  query: SalesPerformanceReportQuery,
  dataScope: UserDataScope,
  report: SalesPerformanceReportDefinition,
  dateRange: ReportDateRange,
  includeProductTotalRows = false,
): Promise<{ data: SalesPerformancePerformanceWiseRow[]; total: number }> {
  const search = query.search ?? '';
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  const isAll = String(query.is_all) === 'true';
  const today = new Date();
  const productWhere = buildProductWhere(dataScope, search, report, today);

  const total = await prisma.product.count({ where: productWhere });

  const products = await prisma.product.findMany({
    where: productWhere,
    select: {
      id: true,
      name: true,
      default_layout_id: true,
    },
    orderBy: { name: 'asc' },
    ...(isAll ? {} : { skip: (page - 1) * limit, take: limit }),
  });

  if (!products.length) {
    return { data: [], total };
  }

  const productIds = products.map((product) => product.id);

  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: productIds },
      ...buildScheduleDateFilter(today),
    },
    select: {
      id: true,
      product_id: true,
      start_datetime: true,
      product_time_slot: {
        select: {
          time_slot_range: {
            select: { start_time: true },
          },
        },
      },
    },
    orderBy: [{ start_datetime: 'asc' }, { id: 'asc' }],
  });

  const scheduleIds = schedules.map((schedule) => schedule.id);
  const schedulesByProduct = new Map<number, typeof schedules>();

  for (const schedule of schedules) {
    const productSchedules = schedulesByProduct.get(schedule.product_id) ?? [];
    productSchedules.push(schedule);
    schedulesByProduct.set(schedule.product_id, productSchedules);
  }

  const [seatsSoldMap, layoutCapacityMap] = await Promise.all([
    fetchScheduleSeatsSold(dataScope, scheduleIds, dateRange),
    fetchMaximumCapacities(products),
  ]);

  const data = products.flatMap((product) => {
    const productSchedules = schedulesByProduct.get(product.id) ?? [];
    const layoutCapacity = layoutCapacityMap.get(product.id) ?? 0;

    return mapProductPerformancesToRows(
      product.name,
      productSchedules,
      seatsSoldMap,
      layoutCapacity,
      includeProductTotalRows,
    );
  });

  return { data, total };
}

export async function fetchSalesPerformanceReportRows(
  query: SalesPerformanceReportQuery,
  dataScope: UserDataScope,
  report: SalesPerformanceReportDefinition,
  dateRange: ReportDateRange,
  dailyTrendHeaders: ListingTableHeaderItem[],
): Promise<{ data: SalesPerformanceReportRow[]; total: number }> {
  const search = query.search ?? '';
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  const isAll = String(query.is_all) === 'true';
  const today = new Date();
  const productWhere = buildProductWhere(dataScope, search, report, today);

  const total = await prisma.product.count({ where: productWhere });

  const products = await prisma.product.findMany({
    where: productWhere,
    select: {
      id: true,
      name: true,
      default_layout_id: true,
      forecast_capacity: true,
      breakeven_capacity: true,
    },
    orderBy: { name: 'asc' },
    ...(isAll ? {} : { skip: (page - 1) * limit, take: limit }),
  });

  if (!products.length) {
    return { data: [], total };
  }

  const productIds = products.map((product) => product.id);

  const scheduleMap = await fetchProductScheduleSummaries(productIds, dateRange, today);

  const [capacityMap, bookingMetrics, fnbProfitMap] = await Promise.all([
    fetchMaximumCapacities(products),
    fetchBookingMetrics(
      buildBookingWhere(dataScope, productIds, dateRange),
      dateRange.asOfDate,
      report.includeProfit,
    ),
    report.includeProfit ? fetchFnbProfitMap(productIds, dateRange) : Promise.resolve(new Map<number, number>()),
  ]);

  const data = products.map((product) => mapProductToRow(product, {
    asOfDate: dateRange.asOfDate,
    report,
    dailyTrendHeaders,
    scheduleMap,
    capacityMap,
    bookingMetrics,
    fnbProfitMap,
  }));

  return { data, total };
}

type DayRange = {
  key: string;
  start: Date;
  end: Date;
};

function buildLastSevenDayRanges(asOfDate: Date): DayRange[] {
  return [6, 5, 4, 3, 2, 1, 0].map((offset) => {
    const date = subDays(asOfDate, offset);
    return {
      key: `day_${format(date, 'dd_MMM').toLowerCase()}`,
      start: startOfDay(date),
      end: endOfDay(date),
    };
  });
}

function getCategoryDayRanges(dateRange: ReportDateRange): DayRange[] {
  if (dateRange.isCustomRange) {
    return buildCalendarDayRanges(dateRange.rangeStart, dateRange.rangeEnd);
  }

  return buildLastSevenDayRanges(dateRange.asOfDate);
}

function formatProductVariant(
  ticketClassName: string | null | undefined,
  detSection: string | null | undefined,
): string {
  const className = ticketClassName?.trim() ?? '';
  const section = detSection?.trim() ?? '';
  if (className && section) {
    return `${className} ${section}`;
  }
  return className || section || '';
}

function buildCategoryWiseBookingWhere(
  dataScope: UserDataScope,
  search: string,
  dateRange: ReportDateRange,
): Prisma.booking_recordWhereInput {
  const dayRanges = getCategoryDayRanges(dateRange);
  const rangeStart = dayRanges[0]?.start ?? dateRange.rangeStart;
  const rangeEnd = dayRanges[dayRanges.length - 1]?.end ?? dateRange.rangeEnd;
  const { organization, business_unit } = dataScope;

  const conditions: Prisma.booking_recordWhereInput[] = [
    { organization_id: organization },
    { product_type: product_type.EVENT },
    { is_deleted: false },
    { booking_status: 'CONVERTED' },
    { booking_date: { gte: rangeStart, lte: rangeEnd } },
  ];

  if (isBusinessUnitUser(dataScope)) {
    conditions.push({ product_business_unit_id: { in: business_unit } });
  }

  if (search.trim()) {
    conditions.push({ product_name: { contains: search.trim() } });
  }

  return { AND: conditions };
}

export async function fetchCategoryWiseReportRows(
  query: SalesPerformanceReportQuery,
  dataScope: UserDataScope,
  dateRange: ReportDateRange,
): Promise<{ data: SalesPerformanceCategoryWiseRow[]; total: number }> {
  const search = query.search ?? '';
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  const isAll = String(query.is_all) === 'true';
  const dayRanges = getCategoryDayRanges(dateRange);

  const records = await prisma.booking_record.findMany({
    where: buildCategoryWiseBookingWhere(dataScope, search, dateRange),
    select: {
      product_id: true,
      product_name: true,
      ticket_class_name: true,
      det_section: true,
      booking_date: true,
      quantity: true,
    },
  });

  type AggregatedRow = {
    productId: number;
    event: string;
    productVariant: string;
    dayCounts: Record<string, number>;
    total: number;
  };

  const aggregated = new Map<string, AggregatedRow>();

  for (const record of records) {
    if (!record.booking_date) continue;

    const productVariant = formatProductVariant(record.ticket_class_name, record.det_section);
    const rowKey = `${record.product_id}|${productVariant}`;
    const qty = Number(record.quantity ?? 0);

    const row = aggregated.get(rowKey) ?? {
      productId: record.product_id,
      event: record.product_name,
      productVariant,
      dayCounts: Object.fromEntries(dayRanges.map((range) => [range.key, 0])),
      total: 0,
    };

    for (const range of dayRanges) {
      if (record.booking_date >= range.start && record.booking_date <= range.end) {
        row.dayCounts[range.key] = (row.dayCounts[range.key] ?? 0) + qty;
        break;
      }
    }

    row.total += qty;
    aggregated.set(rowKey, row);
  }

  const sortedRows = [...aggregated.values()].sort((a, b) => {
    const eventCompare = a.event.localeCompare(b.event);
    if (eventCompare !== 0) return eventCompare;
    return a.productVariant.localeCompare(b.productVariant);
  });

  const total = sortedRows.length;
  const paginatedRows = isAll
    ? sortedRows
    : sortedRows.slice((page - 1) * limit, page * limit);

  const data = paginatedRows.map((row) => {

    const dayFields = Object.fromEntries(
      dayRanges.map((range) => {
        const count = row.dayCounts[range.key] ?? 0;
        return [range.key, count > 0 ? formatCount(count) : ''];
      }),
    );

    return {
      event: row.event,
      product_variant: row.productVariant,
      ...dayFields,
      total: row.total > 0 ? formatCount(row.total) : '',
    };
  });

  return { data, total };
}
