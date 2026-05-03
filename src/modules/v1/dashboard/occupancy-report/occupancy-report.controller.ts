import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { OccupancyReportService } from './occupancy-report.service';
import { NextFunction, Response } from 'express';

const occupancyReportService = new OccupancyReportService();

export class OccupancyReportController {
  async getOccupancyReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await occupancyReportService.getOccupancyReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Occupancy report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Occupancy report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateOccupancyReportPDF(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      // Get all data without pagination for export
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await occupancyReportService.getOccupancyReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `occupancy-report-${Date.now()}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await occupancyReportService.generateOccupancyReportPDF(res, rows.data, {
        title: 'Occupancy Report',
        businessUnitId: query['active_bu_id'] ? Number(query['active_bu_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      });
    } catch (error) {
      next(error);
    }
  }

  async generateOccupancyReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await occupancyReportService.getOccupancyReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `occupancy-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await occupancyReportService.generateOccupancyReportExcel(res, rows.data, {
        title: 'Occupancy Report',
        businessUnitId: query['business_unit_id'] ? Number(query['business_unit_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      });
    } catch (error) {
      next(error);
    }
  }
}
