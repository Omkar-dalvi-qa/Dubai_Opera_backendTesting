import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { GiftCardRedeemReportService } from './giftcard-redeem-report.service';
import { NextFunction, Response } from 'express';

const giftCardRedeemReportService = new GiftCardRedeemReportService();

export class GiftCardRedeemReportController {
  async getGiftCardRedeemReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await giftCardRedeemReportService.getGiftCardRedeemReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Gift card redeem report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Gift card redeem report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateGiftCardRedeemReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, string>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await giftCardRedeemReportService.getGiftCardRedeemReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `giftcard-redeem-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await giftCardRedeemReportService.generateGiftCardRedeemReportExcel(res, rows.data, {
        title: 'Gift Card Redeem Report',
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
