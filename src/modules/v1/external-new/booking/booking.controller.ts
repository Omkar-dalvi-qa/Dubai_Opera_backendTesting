import { NextFunction, Request, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from './booking.service';
import { PaymentService } from '@/modules/v1/payment/payment.service';
import { AppError } from '@/middleware/errorHandler';
import { ReserveNewPayload, ReservePayload } from './booking.types';
import { product_type } from '@prisma/client';
import {
  type BookingLogContext,
  logBookingCreated,
  logBookingFailed,
  logBookingFetched,
  logBookingStarted,
  logBookingUpdated,
  logBookingValidationFailed,
  logPaymentCallbackFailed,
  logPdfGenerationFailed,
} from './booking.logging';

const bookingService = new BookingService();
const paymentService = new PaymentService();

export class BookingController {
  async reserve(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const payload = req.body as ReservePayload;
    const ctx: BookingLogContext = {
      operation: 'reserve',
      distributorId: req.distributor?.id,
      reservationId:
        payload.reservation_id != null && String(payload.reservation_id).length > 0
          ? String(payload.reservation_id)
          : undefined,
    };

    try {
      const data = await bookingService.reserve(req, payload);
      if (data?.reservation_id) {
        ctx.reservationId = String(data.reservation_id);
      }
      logBookingStarted('booking.controller', ctx);
      res.success(data, 'Reserve completed');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async reserveNew(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const payload = req.body as ReserveNewPayload;
    const ctx: BookingLogContext = {
      operation: 'reserveNew',
      distributorId: req.distributor?.id,
      reservationId:
        payload.reservation_id != null && String(payload.reservation_id).length > 0
          ? String(payload.reservation_id)
          : undefined,
    };

    try {
      const data = await bookingService.reserveNew(req, payload);
      if (data?.reservation_id) {
        ctx.reservationId = String(data.reservation_id);
      }
      logBookingStarted('booking.controller', ctx);
      res.success(data, 'Reserve completed');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async extendTime(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const reservationId = String(req.params['reservation_id'] ?? '');
    const ctx: BookingLogContext = {
      operation: 'extendTime',
      distributorId: req.distributor?.id,
      reservationId: reservationId || undefined,
    };

    try {
      const data = await bookingService.extendTime(req, reservationId);
      if (data?.reservation_id) {
        ctx.reservationId = String(data.reservation_id);
      }
      logBookingUpdated('booking.controller', ctx);
      res.success(data, 'Extend time completed');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async checkout(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const reservationId = String((req.body as { reservation_id?: string })?.reservation_id ?? '');
    const ctx: BookingLogContext = {
      operation: 'checkout',
      distributorId: req.distributor?.id,
      reservationId: reservationId || undefined,
    };

    try {
      const data = await bookingService.checkout(req);
      ctx.orderNumber = data.reservation?.order_number ?? undefined;
      ctx.reservationId = data.reservation_id ?? ctx.reservationId;
      logBookingCreated('booking.controller', ctx);
      res.success(
        {
          order_number: data.reservation.order_number,
          reservation_id: data.reservation_id,
        },
        'Checkout completed',
      );
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async getBookingDetailsByTransactionId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { transaction_id } = req.params as { transaction_id: string };
    const ctx: BookingLogContext = {
      operation: 'getBookingDetailsByTransactionId',
      distributorId: req.distributor?.id,
      orderNumber: transaction_id,
    };

    try {
      const { emaarID } = req.query as { emaarID?: string };
      const data = await bookingService.getBookingDetailsByTransactionId(
        req,
        transaction_id,
        emaarID,
      );
      ctx.orderNumber = data?.order_number ?? ctx.orderNumber;
      logBookingFetched('booking.controller', ctx);
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async getBookingDetailsByOrderNumber(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { order_number } = req.params as { order_number: string };
    const ctx: BookingLogContext = {
      operation: 'getBookingDetailsByOrderNumber',
      distributorId: req.distributor?.id,
      orderNumber: order_number,
    };

    try {
      const data = await bookingService.getBookingDetailsByTransactionId(req, order_number);
      const transformedData = {
        order_number: data.order_number,
        reservation_id: data.reservation_id,
        det_barcode: data.det_barcode,
        det_order_id: data.det_order_id,
        customer: data.customer,
        payment_mode: data.payment_mode,
        payment_status: data.payment_status,
        ticket_pdf_urls: data.ticket_pdf_urls,
        receipt_pdf_urls: data.receipt_pdf_urls,
        sub_total: data.sub_total,
        tax_amount: data.tax_amount,
        discount_amount: data.discount_amount,
        grand_total: data.grand_total,
        reservation_items: data.reservation_items.map((item: any) => ({
          id: item.id,
          product_id: item.product_id,
          product_name: item.product_name,
          product_type: item.product_type,
          schedule_id: item.schedule_id,
          start_time: item.start_time,
          end_time: item.end_time,
          unit_price: item.unit_price,
          quantity: item.quantity,
          total_price: item.total_price,
          ...(item.product_type === product_type.EVENT
            ? {
                ticket_class_id: item.ticket_class_id,
                ticket_class_name: item.ticket_class.name,
                zone_id: item.zone_id,
                zone_name: item.zone_name,
                gate_id: item.gate_id,
                gate_name: item.gate_name,
                seat_row: item.seat_row_name,
                seat_number: item.seat_number,
                seat_id: item.seat_id,
              }
            : {
                ticket_class_id: item.ticket_class_id,
                ticket_class_name: item.ticket_class.name,
                ticket_type_id: item.ticket_type_id,
                ticket_type: item.ticket_type.name,
              }),
          selected_addons: item.selected_addons,
        })),
      };

      logBookingFetched('booking.controller', ctx);
      res.success(transformedData, 'Booking details fetched successfully');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async redeemBookings(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: BookingLogContext = {
      operation: 'redeemBookings',
      distributorId: req.distributor?.id,
    };

    try {
      const data = await bookingService.redeemBookings(req);
      logBookingUpdated('booking.controller', ctx);
      res.success(data, 'Bookings redeemed successfully');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async getTicketPdf(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { order_number } = req.params as { order_number: string };
    const ctx: BookingLogContext = {
      operation: 'getTicketPdf',
      distributorId: req.distributor?.id,
      orderNumber: order_number,
    };

    try {
      const data = await bookingService.getTicketPdf(req, order_number);
      logBookingFetched('booking.controller', ctx);
      res.success(data, 'Ticket PDF fetched successfully');
    } catch (error) {
      logPdfGenerationFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async getReservationDetails(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { reservation_id } = req.params as { reservation_id: string };
    const ctx: BookingLogContext = {
      operation: 'getReservationDetails',
      distributorId: req.distributor?.id,
      reservationId: reservation_id,
    };

    try {
      const data = await bookingService.getReservationDetails(req, reservation_id);
      logBookingFetched('booking.controller', ctx);
      res.success(data, 'Reservation details fetched successfully');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async paymentCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await paymentService.handleUpgCallback(req, res);
    } catch (error) {
      logPaymentCallbackFailed('booking.controller', error);
      next(error);
    }
  }

  async payment(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const reservationId = String(req.params['reservation_id'] ?? '').trim();
    const ctx: BookingLogContext = {
      operation: 'payment',
      distributorId: req.distributor?.id,
      reservationId: reservationId || undefined,
    };

    try {
      const isAddonPayment =
        String(req.body?.payment_type ?? '')
          .trim()
          .toLowerCase() === 'addons';

      if (
        !reservationId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)
      ) {
        logBookingValidationFailed('booking.controller', ctx, 'reservation_id');
        res.fail('reservation_id must be a valid UUID', 400);
        return;
      }

      const distributorId = req.distributor?.id;
      if (!distributorId) {
        throw new AppError('Unauthorized', 401);
      }

      const paymentPayload = {
        emaar_customer_id: (req.body as { emaarCustomerId?: string })?.emaarCustomerId,
        customer_name: (req.body as { customer_name?: string })?.customer_name,
        email: (req.body as { email?: string })?.email,
        phone: (req.body as { phone?: string })?.phone,
        payment_mode_id: req.body?.payment_mode_id,
        user_id: distributorId,
        encrypted_card:
          (req.body as { encrypted_upg?: string; encrypted_card?: string })?.encrypted_upg ??
          (req.body as { encrypted_card?: string })?.encrypted_card,
        channel: 'web' as const,
      };

      const data = isAddonPayment
        ? await paymentService.upgPaymentForAddons(req, reservationId, paymentPayload)
        : await paymentService.upgPaymentForReservation(req, reservationId, {
            ...paymentPayload,
            payment_mode_id: req.body.payment_mode_id as number,
          });

      logBookingStarted('booking.controller', ctx);
      res.success(data, isAddonPayment ? 'Add-on payment initiated' : 'Payment initiated');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async releaseReservationSeats(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { reservation_id } = req.body as { reservation_id: string };
    const ctx: BookingLogContext = {
      operation: 'releaseReservationSeats',
      distributorId: req.distributor?.id,
      reservationId: reservation_id,
    };

    try {
      const data = await bookingService.releaseReservationSeats(req, reservation_id);
      logBookingUpdated('booking.controller', ctx);
      res.success(data, 'Reservation seats released successfully');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }

  async refundBooking(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { order_number } = req.body as { order_number: string };
    const ctx: BookingLogContext = {
      operation: 'refundBooking',
      distributorId: req.distributor?.id,
      orderNumber: String(order_number ?? '').trim() || undefined,
    };

    try {
      const data = await bookingService.refundBooking(req, order_number);
      logBookingUpdated('booking.controller', ctx);
      res.success(data, 'Refund Successful');
    } catch (error) {
      logBookingFailed('booking.controller', ctx, error);
      next(error);
    }
  }
}
