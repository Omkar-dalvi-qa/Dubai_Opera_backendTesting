import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SaleSummaryService } from '@/modules/v1/dashboard/sales-summary/sales-summary.service';
import { NextFunction, Response } from 'express';

const salesSummaryService = new SaleSummaryService();

export class SaleSummaryController {
  async getSalesSummary(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await salesSummaryService.getSalesSummary(req.query as any, req.user);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Sales summary fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Sales summary fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateSalesSummaryPDF(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      // Get all data without pagination for export
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await salesSummaryService.getSalesSummary(
        queryWithoutPagination as any,
        req.user,
      );

      const consolidated = query['consolidated'] === 'true';
      const filename = `sales-summary-${Date.now()}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await salesSummaryService.generateSalesSummaryPDF(res, rows.data, {
        title: 'Sales Summary Report',
        businessUnitId: query['business_unit_id'] ? Number(query['business_unit_id']) : undefined,
        userId: query['user_id'] ? Number(query['user_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
        consolidated,
      });
    } catch (error) {
      next(error);
    }
  }

  async generateSalesSummaryExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      // Get all data without pagination for export
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await salesSummaryService.getSalesSummary(
        queryWithoutPagination as any,
        req.user,
      );

      const consolidated = query['consolidated'] === 'true';
      const filename = `sales-summary-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await salesSummaryService.generateSalesSummaryExcel(res, rows.data, {
        title: 'Sales Summary Report',
        businessUnitId: query['business_unit_id'] ? Number(query['business_unit_id']) : undefined,
        userId: query['user_id'] ? Number(query['user_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
        consolidated,
      });
    } catch (error) {
      next(error);
    }
  }
}
