import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { AddonReportService } from './addon-report.service';
import { NextFunction, Response } from 'express';

const addonReportService = new AddonReportService();

export class AddonReportController {
  async getAddonReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await addonReportService.getAddonReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Addon report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Addon report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateAddonReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await addonReportService.getAddonReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `addon-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await addonReportService.generateAddonReportExcel(res, rows.data, {
        title: 'Addon Report',
        businessUnitId: query['business_unit_id'] ? Number(query['business_unit_id']) : undefined,
        userId: query['user_id'] ? Number(query['user_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      });
    } catch (error) {
      next(error);
    }
  }
}
