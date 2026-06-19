import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SalesPerformanceReportService, buildExcelDateRangeLabel } from "./sales-performance-report.service";
import { SalesPerformanceReportQuery } from './sales-performance-report.types';
import { NextFunction, Response } from 'express';

const salesPerformanceReportService = new SalesPerformanceReportService();

export class SalesPerformanceReportController {
  async getSalesPerformanceReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await salesPerformanceReportService.getSalesPerformanceReport(req.query as any, req.user);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Sales performance report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Sales performance report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateSalesPerformanceReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, unknown>;
      const search = typeof query['search'] === 'string' ? query['search'] : '';
      const createdAtMin = query['created_at_min'];
      const createdAtMax = query['created_at_max'];

      const exportQuery: SalesPerformanceReportQuery = {
        search,
        is_all: 'true',
        ...(typeof createdAtMin === 'string' || createdAtMin instanceof Date
          ? { created_at_min: createdAtMin as string | Date }
          : {}),
        ...(typeof createdAtMax === 'string' || createdAtMax instanceof Date
          ? { created_at_max: createdAtMax as string | Date }
          : {}),
      };

      const sheets = await salesPerformanceReportService.getAllReportSheetsForExcel(
        exportQuery,
        req.user,
      );

      const filename = `sales-performance-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await salesPerformanceReportService.generateSalesPerformanceReportExcel(res, sheets, {
        title: 'Sales Performance Report',
        search,
        dateRange: buildExcelDateRangeLabel(exportQuery),
      });
    } catch (error) {
      next(error);
    }
  }
}
