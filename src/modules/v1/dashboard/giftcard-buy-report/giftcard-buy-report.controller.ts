import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { GiftCardBuyReportService } from './giftcard-buy-report.service';
import { NextFunction, Response } from 'express';

const giftCardBuyReportService = new GiftCardBuyReportService();

export class GiftCardBuyReportController {
  async getGiftCardBuyReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await giftCardBuyReportService.getGiftCardBuyReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Gift card buy report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Gift card buy report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateGiftCardBuyReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await giftCardBuyReportService.getGiftCardBuyReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `gift-card-buy-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await giftCardBuyReportService.generateGiftCardBuyReportExcel(res, rows.data, {
        title: 'Gift Card Buy Report',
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
