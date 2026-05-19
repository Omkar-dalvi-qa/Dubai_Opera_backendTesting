import { NextFunction, Response } from 'express';
import { VoucherPromotionService } from './voucher-promotion.service';
import {
  CreateVoucherPromotionPayload,
  UpdateVoucherPromotionPayload,
  ValidatePriceCardApplicabilityPayload,
} from './voucher-promotion.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const voucherPromotionService = new VoucherPromotionService();

export class VoucherPromotionController {
  async getValidVouchersForProduct(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organizationId = req.user.data_scope.organization;
      const productId = Number(req.params['id']);
      // const priceCardIdRaw = req.query['price_card_id'];
      const q = req.query as unknown as {
        sale_channel_ids?: number[];
        ticket_class_id?: number;
      };
      const sale_channel_ids_array = Array.isArray(q.sale_channel_ids)
        ? q.sale_channel_ids
            .map((id) => Number(id))
            .filter((n) => Number.isFinite(n) && n > 0)
        : [];
      const ticket_class_id_number = Number(q.ticket_class_id);
      const vouchers = await voucherPromotionService.getValidVouchersForProduct(
        organizationId,
        productId,
        sale_channel_ids_array,
        ticket_class_id_number,
      );
      res.success(vouchers, 'Valid vouchers fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async getAllVoucherPromotions(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        voucher_status,
        voucher_type,
      } = req.query;

      const { vouchers, total } = await voucherPromotionService.getAllVoucherPromotions(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search || ''),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          voucher_status: voucher_status ? (String(voucher_status) as any) : null,
          voucher_type: voucher_type ? (String(voucher_type) as any) : null,
        },
        req.user,
      );

      if (is_all) {
        res.success(vouchers.data, 'Voucher promotions fetched successfully');
      } else {
        res.paginated(
          vouchers,
          Number(page),
          Number(limit),
          Number(total),
          'Voucher promotions fetched successfully',
        );
      }
    } catch (error: any) {
      next(error);
    }
  }

  async validatePriceCardApplicability(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organizationId = req.user.data_scope.organization;
      const body = req.body as ValidatePriceCardApplicabilityPayload;

      await voucherPromotionService.validatePriceCardApplicability(organizationId, {
        price_card_id: Number(body.price_card_id),
        ticket_class_ids: (body.ticket_class_ids || []).map(Number),
        ticket_type_ids: (body.ticket_type_ids || []).map(Number),
      });

      res.success({ valid: true }, 'Price card is compatible with the selected classes and types');
    } catch (error: any) {
      next(error);
    }
  }

  async getEventScheduleOptions(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const raw = req.query['product_ids'];
      const productIds: number[] = [];
      if (Array.isArray(raw)) {
        for (const item of raw) {
          const n = Number(item);
          if (Number.isFinite(n) && n > 0) productIds.push(n);
        }
      } else if (typeof raw === 'string') {
        for (const part of raw.split(',')) {
          const n = Number(part.trim());
          if (Number.isFinite(n) && n > 0) productIds.push(n);
        }
      } else if (raw != null) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) productIds.push(n);
      }

      const options =
        await voucherPromotionService.getEventScheduleOptionsForProducts(productIds);
      res.success(options, 'Event schedule options fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async getVoucherPromotionById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organizationId = req.user.data_scope.organization;

      const voucher = await voucherPromotionService.getVoucherPromotionById(
        Number(id),
        organizationId,
      );

      res.success(voucher, 'Voucher promotion fetched successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async createVoucherPromotion(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organizationId = req.user.data_scope.organization;
      const payload = req.body as any;

      // Normalize type/voucher_type - support both field names
      if (payload.type && !payload.voucher_type) {
        payload.voucher_type = payload.type;
      }

      // Normalize status/voucher_status - support both field names
      if (payload.status && !payload.voucher_status) {
        payload.voucher_status = payload.status;
      }

      // Normalize time fields - map old field names to new ones
      if (payload.time_start && !payload.start_time) {
        payload.start_time = payload.time_start;
      }
      if (payload.time_end && !payload.end_time) {
        payload.end_time = payload.time_end;
      }

      // Remove legacy fields to avoid confusion
      delete payload.time_start;
      delete payload.time_end;

      // Ensure start_date and end_date are provided
      if (!payload.start_date || !payload.end_date) {
        throw new Error('start_date and end_date are required');
      }

      const voucher = await voucherPromotionService.createVoucherPromotion(
        organizationId,
        payload as CreateVoucherPromotionPayload,
      );

      res.success(voucher, 'Voucher promotion created successfully', 201);
    } catch (error: any) {
      next(error);
    }
  }

  async updateVoucherPromotion(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organizationId = req.user.data_scope.organization;
      const payload = req.body as any;
      // Normalize type/voucher_type - support both field names
      if (payload.type && !payload.voucher_type) {
        payload.voucher_type = payload.type;
      }

      // Normalize status/voucher_status - support both field names
      if (payload.status && !payload.voucher_status) {
        payload.voucher_status = payload.status;
      }

      // Normalize time fields - map old field names to new ones
      if (payload.time_start && !payload.start_time) {
        payload.start_time = payload.time_start;
      }
      if (payload.time_end && !payload.end_time) {
        payload.end_time = payload.time_end;
      }

      // Remove legacy fields to avoid confusion
      delete payload.time_start;
      delete payload.time_end;

      const voucher = await voucherPromotionService.updateVoucherPromotion(
        Number(id),
        organizationId,
        payload as UpdateVoucherPromotionPayload,
      );

      res.success(voucher, 'Voucher promotion updated successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async deleteVoucherPromotion(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organizationId = req.user.data_scope.organization;

      await voucherPromotionService.deleteVoucherPromotion(Number(id), organizationId);

      res.success(null, 'Voucher promotion deleted successfully');
    } catch (error: any) {
      next(error);
    }
  }

  async deleteVoucherPromotionBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organizationId = req.user.data_scope.organization;
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await voucherPromotionService.deleteVoucherPromotionBulk(
        ids,
        organizationId,
      );
      res.success(
        result,
        `Voucher promotion(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error: any) {
      next(error);
    }
  }
}
