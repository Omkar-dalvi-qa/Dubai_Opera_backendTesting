import { ExternalRequest } from '@/middleware/externalAuth';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { Response, NextFunction } from 'express';
import { CashCardService } from '@/modules/v1/external-new/cash-card/cash-card.service';
import { CashCardService as DashboardCashCardService } from '@/modules/v1/cashcard/cashcard.service';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { BookingService as ExternalBookingService } from '@/modules/v1/external-new/booking/booking.service';
import { ReservePayload } from '../booking/booking.types';

const cashCardService = new CashCardService();
const dashboardCashCardService = new DashboardCashCardService();
const bookingService = new BookingService();
const externalBookingService = new ExternalBookingService();

type CashCardLogContext = {
  operation: string;
  distributorId?: number;
  reservationId?: string;
};

function logCashCardSuccess(ctx: CashCardLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_cash_card_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External cash card fetched',
  );
}

function logCashCardFailed(ctx: CashCardLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_cash_card_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      err: error,
    },
    'External cash card failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'cash-card.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
  });
}

function logBookingStarted(ctx: CashCardLogContext, reservationId?: string): void {
  logger.info(
    {
      type: 'external_booking_started',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(reservationId ? { reservationId } : {}),
    },
    'External booking started',
  );
}

function logBookingFailed(ctx: CashCardLogContext, error: unknown, reservationId?: string): void {
  logger.error(
    {
      type: 'external_booking_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(reservationId ? { reservationId } : {}),
      err: error,
    },
    'External booking failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'cash-card.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(reservationId ? { reservationId } : {}),
  });
}

export class CashCardController {
  async getAllCashCards(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: CashCardLogContext = {
      operation: 'getAllCashCards',
      distributorId: req.distributor?.id,
    };

    try {
      const products = await cashCardService.getAllCashCards(req);
      const resultCount = Array.isArray(products) ? products.length : undefined;
      logCashCardSuccess(ctx, resultCount);
      res.success(products, 'Cash card products fetched successfully');
    } catch (error) {
      logCashCardFailed(ctx, error);
      next(error);
    }
  }

  async getUserCashCards(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: CashCardLogContext = {
      operation: 'getUserCashCards',
      distributorId: req.distributor?.id,
    };

    try {
      const cards = await dashboardCashCardService.getCashCardsByUser(req.query);
      logCashCardSuccess(ctx);
      res.success(cards, 'User cash cards fetched successfully');
    } catch (error) {
      logCashCardFailed(ctx, error);
      next(error);
    }
  }

  async verifyCashCardPin(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const payload = req.body as {
      reservation_id: string;
      card_id?: number;
      card_number?: string;
      pin_code: string;
    };
    const ctx: CashCardLogContext = {
      operation: 'verifyCashCardPin',
      distributorId: req.distributor?.id,
      reservationId: payload.reservation_id,
    };

    try {
      const hasCardId = payload.card_id != null && Number(payload.card_id) > 0;
      const cardNumber = String(payload.card_number ?? '').trim();
      const pinCode = String(payload.pin_code ?? '').trim();

      const card = await dashboardCashCardService.verifyCardPin({
        card_id: hasCardId ? Number(payload.card_id) : undefined,
        card_number: hasCardId ? undefined : cardNumber,
        pin_code: pinCode,
      });

      const reservation_adjustment = await bookingService.addGiftCardToReservation(
        payload.reservation_id,
        Number(card.id),
      );

      logCashCardSuccess(ctx);
      res.success(
        {
          card,
          reservation_adjustment,
        },
        'Cash card PIN verified successfully',
      );
    } catch (error) {
      logCashCardFailed(ctx, error);
      next(error);
    }
  }

  async removeGiftCard(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const payload = req.body as { reservation_id: string; card_id: number };
    const ctx: CashCardLogContext = {
      operation: 'removeGiftCard',
      distributorId: req.distributor?.id,
      reservationId: payload.reservation_id,
    };

    try {
      const reservation_adjustment = await bookingService.removeGiftCardFromReservation(
        payload.reservation_id,
        Number(payload.card_id),
      );
      logCashCardSuccess(ctx);
      res.success(
        {
          reservation_adjustment,
        },
        'Cash card removed successfully',
      );
    } catch (error) {
      logCashCardFailed(ctx, error);
      next(error);
    }
  }

  async reserveCashCard(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: CashCardLogContext = {
      operation: 'reserveCashCard',
      distributorId: req.distributor?.id,
    };
    let reservationId: string | undefined;

    try {
      const payload = req.body as {
        reservation_id?: string;
        customer_name: string;
        email: string;
        phone: string;
        expiry_time?: string;
        items: Array<{ product_id: number; quantity: number }>;
      };
      reservationId = payload.reservation_id;
      const products = await cashCardService.getAllCashCards(req);
      const productById = new Map<number, any>(
        (Array.isArray(products) ? products : []).map((product: any) => [
          Number(product.id),
          product,
        ]),
      );
      const body: ReservePayload & { reservation_id?: string } = {
        customer_name: payload.customer_name,
        email: payload.email,
        phone: payload.phone,
        items: Array.isArray(payload.items)
          ? payload.items.map(item => {
              const product = productById.get(Number(item.product_id));
              if (!product) {
                throw new Error(`Product ${item.product_id} is not allowed for this distributor`);
              }
              const ticketClass = Array.isArray(product.tickets) ? product.tickets[0] : null;
              const ticketType =
                ticketClass && Array.isArray(ticketClass.types) ? ticketClass.types[0] : null;
              const scheduleId = Number(product.schedule_id);
              if (!ticketClass?.class_id || !ticketType?.type_id) {
                throw new Error(`Reservation setup is missing for product ${item.product_id}`);
              }
              return {
                product_id: Number(item.product_id),
                ticket_class_id: Number(ticketClass.class_id),
                ticket_type_id: Number(ticketType.type_id),
                selcted_addons: [],
                quantity: Number(item.quantity),
                schedule_id: Number.isFinite(scheduleId) ? scheduleId : 0,
              };
            })
          : [],
      };
      if (payload.reservation_id != null) {
        body.reservation_id = payload.reservation_id;
      }
      req.body = body;
      const data = await externalBookingService.reserve(req, body as ReservePayload);
      const isUpdate =
        body.reservation_id != null &&
        typeof body.reservation_id === 'string' &&
        body.reservation_id.length > 0;

      logBookingStarted(ctx, data?.reservation_id ?? body.reservation_id);
      res.success(
        data,
        isUpdate
          ? 'Cash card reservation updated successfully'
          : 'Cash card reservation created successfully',
      );
    } catch (error) {
      logBookingFailed(ctx, error, reservationId);
      next(error);
    }
  }
}
