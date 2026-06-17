import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { NextFunction, Response } from 'express';
import { ScheduleService } from './schedule.service';

const scheduleService = new ScheduleService();

export class ScheduleController {
  async getAllSchedules(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const raw = (req.query as { product_type?: string }).product_type;
      const tab = String(raw ?? '').trim().toUpperCase();
      const allowed = new Set(['PRODUCT', 'COURSE', 'EVENT', 'CASH_CARD']);
      if (!tab || !allowed.has(tab)) {
        throw new Error(
          'Invalid or missing query param product_type (expected PRODUCT, COURSE, EVENT, or CASH_CARD)',
        );
      }

      const dates = await scheduleService.getAllSchedules(req.user, tab);
      res.success({ dates }, 'Schedule dates fetched successfully');
    } catch (error) {
      console.log('getAllSchedules error:', error);
      next(error);
    }
  }

  async getProductTimeSlots(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { product_id, class_id, type_id, date } = req.query;

      const productId = Number(product_id);
      const classId = Number(class_id);
      const typeId = Number(type_id);

      const dateValue = typeof date === 'string' ? date.trim() : '';
      const hasDate = dateValue.length > 0;

      let parsedDate: Date | undefined = undefined;

      if (hasDate) {
        const parsedDateMs = Date.parse(dateValue);
        if (Number.isNaN(parsedDateMs)) {
          throw new Error('Invalid query param: date');
        }
        parsedDate = new Date(parsedDateMs);
      }

      if (
        !Number.isFinite(productId) ||
        !Number.isFinite(classId) ||
        !Number.isFinite(typeId)
      ) {
        throw new Error('Invalid query params: product_id, class_id, type_id');
      }

      const result = await scheduleService.getProductTimeSlots(
        productId,
        classId,
        typeId,
        parsedDate,
      );

      res.success(result, 'Product time slots fetched successfully');
    } catch (error) {
      console.log('getProductTimeSlots error:', error);
      next(error);
    }
  }

  async getEventOccurrences(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { product_id, date } = req.query;

      const productId = Number(product_id);
      const dateYmd = String(date ?? '').trim();

      if (!Number.isFinite(productId)) {
        throw new Error('Invalid query params: product_id');
      }

      if (dateYmd && !/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
        throw new Error('Invalid query params: date (expected YYYY-MM-DD)');
      }

      const result = await scheduleService.getEventOccurrences(
        req,
        req.user,
        productId,
        dateYmd,
      );

      res.success(result, 'Event occurrences fetched successfully');
    } catch (error) {
      console.log('getEventOccurrences error:', error);
      next(error);
    }
  }

  async getSeatPrices(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const body = (req.body ?? {}) as {
        price_card_id?: number;
        ticket_type_id?: number;
        ticket_class_id?: number;
        ticket_class_ids?: number[]; // legacy
      };

      const priceCardId = Number(body.price_card_id);
      const ticketTypeIdRaw = body.ticket_type_id;
      const ticketTypeId =
        ticketTypeIdRaw == null ? null : Number(ticketTypeIdRaw);
      const classId =
        body.ticket_class_id == null ? null : Number(body.ticket_class_id);
      const classIdsRaw = Array.isArray(body.ticket_class_ids)
        ? body.ticket_class_ids
        : [];
      const legacyIds = Array.from(
        new Set(
          classIdsRaw.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0),
        ),
      );
      const classIds = Array.from(
        new Set(
          [
            ...(Number.isFinite(classId ?? NaN) && (classId as number) > 0
              ? [classId as number]
              : []),
            ...legacyIds,
          ].filter((n) => Number.isFinite(n) && n > 0),
        ),
      );

      if (!Number.isFinite(priceCardId) || priceCardId <= 0) {
        throw new Error('Invalid body: price_card_id');
      }
      if (
        ticketTypeId != null &&
        (!Number.isFinite(ticketTypeId) || ticketTypeId <= 0)
      ) {
        throw new Error('Invalid body: ticket_type_id');
      }
      if (classIds.length === 0) {
        res.success({ prices: {} }, 'Seat prices fetched successfully');
        return;
      }

      // const result = await scheduleService.getSeatPricesForPriceCard(
      //   req.user,
      //   priceCardId,
      //   ticketTypeId,
      //   classIds,
      // );
      const rows = await scheduleService.getSeatPriceRowsForPriceCard(
        req.user,
        priceCardId,
        classIds,
      );
      // For this endpoint, return a compact payload for the POS client.
      // Do not wrap with {success,message,data,...} and do not include the legacy `prices` map.
      const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      res.status(200).json({ row });
    } catch (error) {
      console.log('getSeatPrices error:', error);
      next(error);
    }
  }

  async getScheduleTicketVariants(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const scheduleId = Number((req.query as { schedule_id?: string }).schedule_id);
      if (!Number.isFinite(scheduleId) || scheduleId <= 0) {
        throw new Error('Invalid query params: schedule_id');
      }

      const tickets = await scheduleService.getScheduleTicketVariants(req.user, scheduleId);
      res.success({ tickets }, 'Schedule ticket variants fetched successfully');
    } catch (error) {
      console.log('getScheduleTicketVariants error:', error);
      next(error);
    }
  }

  async getPriceCardClasses(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const priceCardId = Number((req.query as any)?.price_card_id);
      if (!Number.isFinite(priceCardId) || priceCardId <= 0) {
        throw new Error('Invalid query params: price_card_id');
      }

      const rows = await scheduleService.getPriceCardClasses(req.user, priceCardId);
      res.success({ classes: rows }, 'Price card classes fetched successfully');
    } catch (error) {
      console.log('getPriceCardClasses error:', error);
      next(error);
    }
  }
}
