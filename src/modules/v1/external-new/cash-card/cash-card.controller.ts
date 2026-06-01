import { ExternalRequest } from '@/middleware/externalAuth';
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

export class CashCardController {
  async getAllCashCards(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const products = await cashCardService.getAllCashCards(req);
      res.success(products, 'Cash card products fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getUserCashCards(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const cards = await dashboardCashCardService.getCashCardsByUser(req.query);
      res.success(cards, 'User cash cards fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async verifyCashCardPin(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as {
        reservation_id: string;
        card_id?: number;
        card_number?: string;
        pin_code: string;
      };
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

      res.success(
        {
          card,
          reservation_adjustment,
        },
        'Cash card PIN verified successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  async removeGiftCard(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as { reservation_id: string; card_id: number };
      const reservation_adjustment = await bookingService.removeGiftCardFromReservation(
        payload.reservation_id,
        Number(payload.card_id),
      );
      res.success(
        {
          reservation_adjustment,
        },
        'Cash card removed successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  async reserveCashCard(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as {
        reservation_id?: string;
        customer_name: string;
        email: string;
        phone: string;
        expiry_time?: string;
        items: Array<{ product_id: number; quantity: number }>;
      };
      const products = await cashCardService.getAllCashCards(req);
      const productById = new Map<number, any>(
        (Array.isArray(products) ? products : []).map((product: any) => [
          Number(product.id),
          product,
        ]),
      );
      //   const today = new Date().toISOString().slice(0, 10);
      const body: ReservePayload & { reservation_id?: string } = {
        customer_name: payload.customer_name,
        email: payload.email,
        phone: payload.phone,
        //   expiry_time: payload.expiry_time,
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
                // date: today,
                // category_id: null,
                product_id: Number(item.product_id),
                ticket_class_id: Number(ticketClass.class_id),
                ticket_type_id: Number(ticketType.type_id),
                // ticket_class: {
                //   id: Number(ticketClass.class_id),
                //   name: String(ticketClass.class_name ?? ''),
                // },
                // ticket_type: {
                //   id: Number(ticketType.type_id),
                //   name: String(ticketType.type_name ?? ''),
                // },
                // price: Number(ticketType.price ?? product.price ?? 0),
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
      const isUpdate = body.reservation_id != null && typeof body.reservation_id === 'string' && body.reservation_id.length > 0;
      res.success(
        data,
        isUpdate
          ? 'Cash card reservation updated successfully'
          : 'Cash card reservation created successfully',
      );
    } catch (error) {
      console.log('createCashCardReservation error:', error);
      next(error);
    }
  }
}
