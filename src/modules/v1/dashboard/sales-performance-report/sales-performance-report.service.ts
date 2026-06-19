import ExcelJS from 'exceljs';
import { format } from 'date-fns';
import { SalesPerformanceReportQuery, ListingTableHeaderItem } from './sales-performance-report.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  SALES_PERFORMANCE_REPORT_COLORS,
  SALES_PERFORMANCE_REPORT_OPTIONS,
  SALES_PERFORMANCE_REPORTS,
  SalesPerformanceReportType,
} from './sales-performance-report.config';
import { fetchCategoryWiseReportRows, fetchPerformanceWiseReportRows, fetchSalesPerformanceReportRows, resolveReportDateRange } from './sales-performance-report.data';

export function buildExcelDateRangeLabel(query: SalesPerformanceReportQuery): string | undefined {
  const hasMin = query.created_at_min != null && String(query.created_at_min).trim() !== '';
  const hasMax = query.created_at_max != null && String(query.created_at_max).trim() !== '';
  if (!hasMin && !hasMax) {
    return undefined;
  }

  const { rangeStart, rangeEnd } = resolveReportDateRange(query);
  return `${format(rangeStart, 'dd-MMM-yyyy')} to ${format(rangeEnd, 'dd-MMM-yyyy')}`;
}

type ExcelColumnDef = {
  key: string;
  title: string;
  headerColor?: string;
  rowColor?: string;
};

type ExcelHeaderSegment =
  | { kind: 'column'; column: ExcelColumnDef }
  | { kind: 'group'; title: string; headerColor?: string; columns: ExcelColumnDef[] };

type ReportSheetData = {
  name: string;
  sheetName: string;
  rowLayout: 'product' | 'performance_wise' | 'category_wise';
  includeExcelTotalRow: boolean;
  totalRowLabel?: string;
  tableHeader: ListingTableHeaderItem[];
  data: Record<string, string | number | undefined>[];
};

const DEFAULT_HEADER_COLOR = '#d9d9d9';
const DEFAULT_DATA_COLOR = '#ffffff';
const TOTAL_ROW_COLOR = '#d9d9d9';

const PERCENTAGE_COLUMN_KEYS = new Set([
  'forecast_percentage',
  'break_even_percentage',
  'actual_excl_comps_percentage',
  'box_office',
  'do_website',
  'reseller',
]);

function hexToArgb(hex?: string, fallback = 'FFFFFFFF'): string {
  if (!hex) return fallback;
  const normalized = hex.replace('#', '').trim();
  if (normalized.length !== 6) return fallback;
  return `FF${normalized.toUpperCase()}`;
}

function getExcelColumnName(colIndex: number): string {
  let name = '';
  let index = colIndex;

  while (index > 0) {
    index -= 1;
    name = String.fromCharCode(65 + (index % 26)) + name;
    index = Math.floor(index / 26);
  }

  return name || 'A';
}

function getUniqueSheetName(name: string, usedNames: Set<string>): string {
  const sanitized = name.replace(/[\\/*?:[\]]/g, '').trim();
  let base = sanitized.slice(0, 31) || 'Report';
  let sheetName = base;
  let counter = 1;

  while (usedNames.has(sheetName)) {
    const suffix = ` ${counter}`;
    base = sanitized.slice(0, Math.max(1, 31 - suffix.length));
    sheetName = `${base}${suffix}`;
    counter += 1;
  }

  usedNames.add(sheetName);
  return sheetName;
}

function parseHeaderSegments(headers: ListingTableHeaderItem[]): ExcelHeaderSegment[] {
  const segments: ExcelHeaderSegment[] = [];

  for (const header of headers) {
    if (header.children?.length) {
      const columns = header.children
        .filter((child) => child.key)
        .map((child) => ({
          key: child.key as string,
          title: child.title.toUpperCase(),
          headerColor: child.color ?? header.color,
          rowColor: child.row_color ?? header.row_color,
        }));

      if (columns.length) {
        segments.push({
          kind: 'group',
          title: header.title.toUpperCase(),
          headerColor: header.color,
          columns,
        });
      }
      continue;
    }

    if (header.key) {
      segments.push({
        kind: 'column',
        column: {
          key: header.key,
          title: header.title.toUpperCase(),
          headerColor: header.color,
          rowColor: header.row_color,
        },
      });
    }
  }

  return segments;
}

function getColumnsFromSegments(segments: ExcelHeaderSegment[]): ExcelColumnDef[] {
  return segments.flatMap((segment) => (
    segment.kind === 'group' ? segment.columns : [segment.column]
  ));
}

function hideRepeatedColumnForExcel(
  rows: Record<string, string | number | undefined>[],
  columnKey: string,
): Record<string, string | number | undefined>[] {
  let lastValue = '';

  return rows.map((row) => {
    if (row['row_type'] === 'total') {
      lastValue = '';
      return row;
    }

    const value = String(row[columnKey] ?? '');
    if (value && value === lastValue) {
      return { ...row, [columnKey]: '' };
    }

    if (value) {
      lastValue = value;
    }

    return row;
  });
}

function prepareRowsForExcelExport(
  rowLayout: ReportSheetData['rowLayout'],
  data: Record<string, string | number | undefined>[],
): Record<string, string | number | undefined>[] {
  if (rowLayout === 'performance_wise') {
    return hideRepeatedColumnForExcel(data, 'product');
  }

  return data;
}

function addSerialNoForExcel(
  includeSerialNo: boolean,
  rowLayout: ReportSheetData['rowLayout'],
  tableHeader: ListingTableHeaderItem[],
  data: Record<string, string | number | undefined>[],
): {
  tableHeader: ListingTableHeaderItem[];
  data: Record<string, string | number | undefined>[];
} {
  if (!includeSerialNo || rowLayout !== 'product') {
    return { tableHeader, data };
  }

  return {
    tableHeader: [{ key: 'serial_no', title: 'S.N', sortable: false }, ...tableHeader],
    data: data.map((row, index) => ({
      serial_no: index + 1,
      ...row,
    })),
  };
}

function getDayColumnsFromHeader(tableHeader: ListingTableHeaderItem[]): { key: string; title: string }[] {
  return tableHeader
    .filter((header) => header.key?.startsWith('day_'))
    .map((header) => ({
      key: header.key as string,
      title: header.title,
    }));
}

function buildCategoryWiseExcelRows(
  data: Record<string, string | number | undefined>[],
  dayKeys: string[],
): Record<string, string | number | undefined>[] {
  const groups: {
    event: string;
    variants: Record<string, string | number | undefined>[];
  }[] = [];

  for (const row of data) {
    const event = String(row['event'] ?? '');
    const lastGroup = groups[groups.length - 1];

    if (!lastGroup || lastGroup.event !== event) {
      groups.push({ event, variants: [row] });
      continue;
    }

    lastGroup.variants.push(row);
  }

  const excelRows: Record<string, string | number | undefined>[] = [];

  for (const group of groups) {
    const eventTotal = group.variants.reduce(
      (sum, variant) => sum + (parseNumericValue(variant['total']) ?? 0),
      0,
    );

    excelRows.push({
      row_type: 'event_header',
      event_product_variant: group.event,
      ...Object.fromEntries(dayKeys.map((key) => [key, ''])),
      total: eventTotal > 0 ? formatTotalCount(eventTotal) : '',
    });

    for (const variant of group.variants) {
      excelRows.push({
        row_type: 'variant_detail',
        event_product_variant: String(variant['product_variant'] ?? ''),
        ...Object.fromEntries(dayKeys.map((key) => [key, variant[key] ?? ''])),
        total: variant['total'] ?? '',
      });
    }
  }

  return excelRows;
}

function writeCategoryWiseExcelTable(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  dayColumns: { key: string; title: string }[],
  data: Record<string, string | number | undefined>[],
): number {
  const columns = [
    { key: 'event_product_variant', title: 'Event / Product Variant' },
    ...dayColumns.map((column) => ({ key: column.key, title: column.title.toUpperCase() })),
    { key: 'total', title: 'TOTAL' },
  ];

  let colIndex = 1;
  for (const column of columns) {
    const cell = sheet.getCell(`${getExcelColumnName(colIndex)}${startRow}`);
    cell.value = column.title;
    applyCellStyle(cell, {
      fillColor: SALES_PERFORMANCE_REPORT_COLORS.performanceWiseHeader,
      fontColor: SALES_PERFORMANCE_REPORT_COLORS.performanceWiseHeaderFont,
      bold: true,
      horizontal: colIndex === 1 ? 'left' : 'center',
    });
    colIndex += 1;
  }

  sheet.getRow(startRow).height = 22;

  let dataRowIndex = startRow + 1;

  for (const row of data) {
    const isEventHeader = row['row_type'] === 'event_header';

    columns.forEach((column, index) => {
      const cell = sheet.getCell(`${getExcelColumnName(index + 1)}${dataRowIndex}`);
      cell.value = row[column.key] ?? '';
      applyCellStyle(cell, {
        fillColor: isEventHeader ? TOTAL_ROW_COLOR : DEFAULT_DATA_COLOR,
        bold: isEventHeader,
        horizontal: index === 0 ? 'left' : (column.key === 'total' ? 'right' : 'center'),
      });
    });

    dataRowIndex += 1;
  }

  sheet.columns = columns.map((column, index) => ({
    width: Math.min(Math.max(column.title.length + (index === 0 ? 12 : 4), index === 0 ? 28 : 14), 42),
  }));

  return dataRowIndex;
}

function parseNumericValue(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (typeof value === 'number') {
    return value;
  }

  const cleaned = value.replace(/,/g, '').replace(/%/g, '').trim();
  if (!cleaned) {
    return null;
  }

  const parsed = Number(cleaned);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatTotalCount(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (Number.isInteger(rounded)) {
    return rounded.toLocaleString('en-US');
  }
  return rounded.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatTotalPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function isPercentageColumn(key: string): boolean {
  return PERCENTAGE_COLUMN_KEYS.has(key) || key.endsWith('_percentage');
}

function buildExcelTotalRow(
  columns: ExcelColumnDef[],
  data: Record<string, string | number | undefined>[],
  label: string,
): Record<string, string | number> {
  const totalRow: Record<string, string | number> = {};

  for (const column of columns) {
    if (['serial_no', 'show_name', 'dates', 'days_to_live'].includes(column.key)) {
      continue;
    }

    const values = data
      .map((row) => parseNumericValue(row[column.key]))
      .filter((value): value is number => value !== null);

    if (!values.length) {
      totalRow[column.key] = '';
      continue;
    }

    if (isPercentageColumn(column.key)) {
      const average = values.reduce((sum, value) => sum + value, 0) / values.length;
      totalRow[column.key] = formatTotalPercent(average);
      continue;
    }

    const sum = values.reduce((acc, value) => acc + value, 0);
    totalRow[column.key] = formatTotalCount(sum);
  }

  totalRow['show_name'] = label;
  return totalRow;
}

function writeExcelTotalRow(
  sheet: ExcelJS.Worksheet,
  rowIndex: number,
  columns: ExcelColumnDef[],
  totalRow: Record<string, string | number>,
): void {
  const serialNoIndex = columns.findIndex((column) => column.key === 'serial_no');
  const labelStartIndex = columns.findIndex((column) => column.key === 'show_name');
  const labelEndIndex = columns.findIndex((column) => column.key === 'days_to_live');
  const hasMergedLabel = labelStartIndex >= 0 && labelEndIndex >= labelStartIndex;

  if (serialNoIndex >= 0) {
    const serialCell = sheet.getCell(`${getExcelColumnName(serialNoIndex + 1)}${rowIndex}`);
    serialCell.value = '';
    applyCellStyle(serialCell, {
      fillColor: TOTAL_ROW_COLOR,
      bold: true,
      horizontal: 'center',
    });
  }

  if (hasMergedLabel) {
    sheet.mergeCells(
      `${getExcelColumnName(labelStartIndex + 1)}${rowIndex}:${getExcelColumnName(labelEndIndex + 1)}${rowIndex}`,
    );
    const labelCell = sheet.getCell(`${getExcelColumnName(labelStartIndex + 1)}${rowIndex}`);
    labelCell.value = totalRow['show_name'] ?? '';
    applyCellStyle(labelCell, {
      fillColor: TOTAL_ROW_COLOR,
      bold: true,
      horizontal: 'left',
    });
  }

  columns.forEach((column, index) => {
    if (index === serialNoIndex) {
      return;
    }

    if (hasMergedLabel && index >= labelStartIndex && index <= labelEndIndex) {
      return;
    }

    const cell = sheet.getCell(`${getExcelColumnName(index + 1)}${rowIndex}`);
    cell.value = totalRow[column.key] ?? '';
    applyCellStyle(cell, {
      fillColor: TOTAL_ROW_COLOR,
      bold: true,
      horizontal: index === 0 ? 'left' : 'center',
    });
  });
}

function applyCellStyle(
  cell: ExcelJS.Cell,
  options: {
    fillColor?: string;
    fontColor?: string;
    bold?: boolean;
    horizontal?: 'left' | 'center' | 'right';
    wrap?: boolean;
  },
): void {
  cell.font = {
    bold: options.bold ?? false,
    size: 10,
    ...(options.fontColor ? { color: { argb: hexToArgb(options.fontColor) } } : {}),
  };
  cell.alignment = {
    vertical: 'middle',
    horizontal: options.horizontal ?? 'center',
    wrapText: options.wrap ?? true,
  };
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: hexToArgb(options.fillColor, hexToArgb(DEFAULT_DATA_COLOR)) },
  };
  cell.border = {
    top: { style: 'thin', color: { argb: 'FFB4B4B4' } },
    left: { style: 'thin', color: { argb: 'FFB4B4B4' } },
    bottom: { style: 'thin', color: { argb: 'FFB4B4B4' } },
    right: { style: 'thin', color: { argb: 'FFB4B4B4' } },
  };
}

function writeStyledTable(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  segments: ExcelHeaderSegment[],
  data: Record<string, string | number | undefined>[],
  options?: {
    includeTotalRow?: boolean;
    totalRowLabel?: string;
    rowLayout?: 'product' | 'performance_wise' | 'category_wise';
  },
): number {
  const columns = getColumnsFromSegments(segments);
  const isPerformanceWise = options?.rowLayout === 'performance_wise';
  const groupRow = startRow;
  const subHeaderRow = startRow + 1;
  let colIndex = 1;

  if (isPerformanceWise) {
    for (const column of columns) {
      const cell = sheet.getCell(`${getExcelColumnName(colIndex)}${groupRow}`);
      cell.value = column.title;
      applyCellStyle(cell, {
        fillColor: SALES_PERFORMANCE_REPORT_COLORS.performanceWiseHeader,
        fontColor: SALES_PERFORMANCE_REPORT_COLORS.performanceWiseHeaderFont,
        bold: true,
        horizontal: colIndex === 1 ? 'left' : 'center',
      });
      colIndex += 1;
    }

    sheet.getRow(groupRow).height = 22;
  } else {
    for (const segment of segments) {
      if (segment.kind === 'column') {
        const colLetter = getExcelColumnName(colIndex);
        sheet.mergeCells(`${colLetter}${groupRow}:${colLetter}${subHeaderRow}`);
        const cell = sheet.getCell(`${colLetter}${groupRow}`);
        cell.value = segment.column.title;
        applyCellStyle(cell, {
          fillColor: segment.column.headerColor ?? DEFAULT_HEADER_COLOR,
          bold: true,
          horizontal: colIndex === 1 ? 'left' : 'center',
        });
        colIndex += 1;
        continue;
      }

      const startCol = colIndex;
      const endCol = colIndex + segment.columns.length - 1;
      const startLetter = getExcelColumnName(startCol);
      const endLetter = getExcelColumnName(endCol);

      sheet.mergeCells(`${startLetter}${groupRow}:${endLetter}${groupRow}`);
      const groupCell = sheet.getCell(`${startLetter}${groupRow}`);
      groupCell.value = segment.title;
      applyCellStyle(groupCell, {
        fillColor: segment.headerColor ?? DEFAULT_HEADER_COLOR,
        bold: true,
      });

      for (const column of segment.columns) {
        const cell = sheet.getCell(`${getExcelColumnName(colIndex)}${subHeaderRow}`);
        cell.value = column.title;
        applyCellStyle(cell, {
          fillColor: column.headerColor ?? segment.headerColor ?? DEFAULT_HEADER_COLOR,
          bold: true,
        });
        colIndex += 1;
      }
    }

    sheet.getRow(groupRow).height = 22;
    sheet.getRow(subHeaderRow).height = 30;
  }

  let dataRowIndex = isPerformanceWise ? groupRow + 1 : subHeaderRow + 1;

  for (const row of data) {
    const rowType = row['row_type'];
    const isTotalRow = rowType === 'total';
    const isProductHeader = rowType === 'detail' && Boolean(row['product']);

    columns.forEach((column, index) => {
      const cell = sheet.getCell(`${getExcelColumnName(index + 1)}${dataRowIndex}`);
      cell.value = row[column.key] ?? '';
      applyCellStyle(cell, {
        fillColor: isTotalRow ? TOTAL_ROW_COLOR : (column.rowColor ?? DEFAULT_DATA_COLOR),
        bold: isTotalRow || (isProductHeader && column.key === 'product'),
        horizontal: index === 0 || column.key === 'product' ? 'left' : 'center',
      });
    });
    dataRowIndex += 1;
  }

  if (options?.includeTotalRow && data.length > 0) {
    const totalRow = buildExcelTotalRow(
      columns,
      data,
      options.totalRowLabel ?? `Total Live Shows ${new Date().getFullYear()}`,
    );
    writeExcelTotalRow(sheet, dataRowIndex, columns, totalRow);
    dataRowIndex += 1;
  }

  sheet.columns = columns.map((column, index) => ({
    width: Math.min(Math.max(column.title.length + (index === 0 ? 8 : 4), 14), 42),
  }));

  return dataRowIndex;
}

export class SalesPerformanceReportService {
  private async fetchReportByType(
    query: SalesPerformanceReportQuery,
    user: AuthenticatedRequest['user'],
    reportType: SalesPerformanceReportType,
    options?: {
      includePerformanceWiseTotalRows?: boolean;
    },
  ) {
    const dataScope = user.data_scope;

    if (!dataScope.organization) {
      throw new Error('The user is not assigned to any organization');
    }

    const report = SALES_PERFORMANCE_REPORTS[reportType];

    if (!report) {
      throw new Error(`Unsupported report type: ${reportType}`);
    }

    const today = new Date();
    const dateRange = resolveReportDateRange(query, today);
    const tableHeader = report.buildTableHeader(dateRange);
    const dailyTrendHeaders = tableHeader
      .find((header) => header.title === 'Daily Trend')
      ?.children ?? [];

    const { data, total } = report.rowLayout === 'category_wise'
      ? await fetchCategoryWiseReportRows(query, dataScope, dateRange)
      : report.rowLayout === 'performance_wise'
        ? await fetchPerformanceWiseReportRows(
          query,
          dataScope,
          report,
          dateRange,
          options?.includePerformanceWiseTotalRows ?? false,
        )
        : await fetchSalesPerformanceReportRows(
          query,
          dataScope,
          report,
          dateRange,
          dailyTrendHeaders,
        );

    return { report, tableHeader, data, total };
  }

  async getSalesPerformanceReport(
    query: SalesPerformanceReportQuery,
    user: AuthenticatedRequest['user'],
  ) {
    const reportType = (query.report_type ?? 'dsr') as SalesPerformanceReportType;
    const { tableHeader, data, total } = await this.fetchReportByType(query, user, reportType);

    return {
      rows: {
        pageHeader: {
          title: 'Sales Performance Report',
          key: 'sales_performance_report',
          showSearch: true,
          showAdd: false,
          showActionColumn: false,
          showBulkDelete: false,
          showDateRangeFilter: true,
          showExportPdf: false,
          showExportExcel: true,
          filterBy: [
            {
              key: 'report_type',
              label: 'Report Type',
              type: 'select',
              options: SALES_PERFORMANCE_REPORT_OPTIONS.map((option) => ({
                label: option.name,
                value: option.id,
              })),
            },
          ],
        },
        tableHeader,
        data,
      },
      total,
    };
  }

  async getAllReportSheetsForExcel(
    query: SalesPerformanceReportQuery,
    user: AuthenticatedRequest['user'],
  ): Promise<ReportSheetData[]> {
    const exportQuery: SalesPerformanceReportQuery = {
      ...query,
      is_all: 'true',
    };

    const sheets: ReportSheetData[] = [];

    for (const option of SALES_PERFORMANCE_REPORT_OPTIONS) {
      const report = SALES_PERFORMANCE_REPORTS[option.id as SalesPerformanceReportType];
      const { tableHeader, data } = await this.fetchReportByType(
        exportQuery,
        user,
        option.id as SalesPerformanceReportType,
        {
          includePerformanceWiseTotalRows: report.rowLayout === 'performance_wise',
        },
      );

      const preparedData = report.rowLayout === 'category_wise'
        ? (data as Record<string, string | number | undefined>[])
        : prepareRowsForExcelExport(
          report.rowLayout,
          data as Record<string, string | number | undefined>[],
        );
      const { tableHeader: excelTableHeader, data: excelData } = addSerialNoForExcel(
        report.includeSerialNo,
        report.rowLayout,
        tableHeader,
        preparedData,
      );

      sheets.push({
        name: report.name,
        sheetName: report.excelSheetName,
        rowLayout: report.rowLayout,
        includeExcelTotalRow: report.includeExcelTotalRow,
        totalRowLabel: report.getExcelTotalRowLabel(new Date().getFullYear()),
        tableHeader: excelTableHeader,
        data: excelData,
      });
    }

    return sheets;
  }

  async generateSalesPerformanceReportExcel(
    stream: unknown,
    sheets: ReportSheetData[],
    options?: {
      title?: string;
      search?: string;
      dateRange?: string;
    },
  ): Promise<void> {
    const workbook = new ExcelJS.Workbook();

    const usedSheetNames = new Set<string>();

    for (const sheetData of sheets) {
      const dayColumns = getDayColumnsFromHeader(sheetData.tableHeader);
      const isCategoryWise = sheetData.rowLayout === 'category_wise';
      const segments = parseHeaderSegments(sheetData.tableHeader);
      const columns = getColumnsFromSegments(segments);
      const columnCount = isCategoryWise ? dayColumns.length + 2 : columns.length;
      const sheetName = getUniqueSheetName(sheetData.sheetName, usedSheetNames);
      const sheet = workbook.addWorksheet(sheetName);

      let currentRow = 1;
      const lastColumn = getExcelColumnName(Math.max(columnCount, 1));

      sheet.mergeCells(`A${currentRow}:${lastColumn}${currentRow}`);
      const titleCell = sheet.getCell(`A${currentRow}`);
      titleCell.value = options?.title ?? 'Sales Performance Report';
      titleCell.font = { size: 16, bold: true };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      currentRow += 1;

      sheet.mergeCells(`A${currentRow}:${lastColumn}${currentRow}`);
      const subtitleCell = sheet.getCell(`A${currentRow}`);
      subtitleCell.value = sheetData.name;
      subtitleCell.font = { size: 12, bold: true };
      subtitleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      currentRow += 2;

      if (options?.search) {
        sheet.getCell(`A${currentRow}`).value = `Search: ${options.search}`;
        sheet.getCell(`A${currentRow}`).font = { italic: true, size: 10 };
        currentRow += 1;
      }

      if (options?.dateRange) {
        sheet.getCell(`A${currentRow}`).value = `Date Range: ${options.dateRange}`;
        sheet.getCell(`A${currentRow}`).font = { italic: true, size: 10 };
        currentRow += 1;
      }

      currentRow += 1;
      if (isCategoryWise) {
        const dayKeys = dayColumns.map((column) => column.key);
        writeCategoryWiseExcelTable(
          sheet,
          currentRow,
          dayColumns,
          buildCategoryWiseExcelRows(sheetData.data, dayKeys),
        );
      } else {
        writeStyledTable(sheet, currentRow, segments, sheetData.data, {
          includeTotalRow: sheetData.includeExcelTotalRow,
          totalRowLabel: sheetData.totalRowLabel,
          rowLayout: sheetData.rowLayout,
        });
      }
    }

    await workbook.xlsx.write(stream as any);
  }
}
