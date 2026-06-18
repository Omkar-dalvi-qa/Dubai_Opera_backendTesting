import { NextFunction, Request, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { logger, secureLogger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { BookingService } from './booking.service';
import { PaymentService } from '@/modules/v1/payment/payment.service';
import { AppError } from '@/middleware/errorHandler';
import { ReserveNewPayload, ReservePayload } from './booking.types';
import { product_type } from '@prisma/client';

const bookingService = new BookingService();
const paymentService = new PaymentService();

export class BookingController {
  async reserve(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.reserve(req, req.body as ReservePayload);
      res.success(data, 'Reserve completed');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'reserve',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async reserveNew(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.reserveNew(req, req.body as ReserveNewPayload);
      res.success(data, 'Reserve completed');
    } catch (error) {
      next(error);
    }
  }

  async extendTime(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.extendTime(req, String(req.params['reservation_id'] ?? ''));
      res.success(data, 'Extend time completed');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'extendTime',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async checkout(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.checkout(req);
      const transformedData = {
        order_number: data.reservation.order_number,
        reservation_id: data.reservation_id,
      };
      res.success(transformedData, 'Checkout completed');
    } catch (error) {
      next(error);
    }
  }

  async getBookingDetailsByTransactionId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const { emaarID } = req.query as { emaarID?: string };
      const data = await bookingService.getBookingDetailsByTransactionId(req,transaction_id,emaarID);
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'getBookingDetailsByTransactionId',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async getBookingDetailsByOrderNumber(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params as { order_number: string };
      const orderNumber = order_number;
      const data = await bookingService.getBookingDetailsByTransactionId(req, orderNumber);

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

      res.success(transformedData, 'Booking details fetched successfully');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'getBookingDetailsByOrderNumber',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async redeemBookings(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.redeemBookings(req);
      res.success(data, 'Bookings redeemed successfully');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'redeemBookings',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async getTicketPdf(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { order_number } = req.params as { order_number: string };
    const orderNumber = order_number;
    const partnerId = Number(req.distributor?.id);

    try {
      const data = await bookingService.getTicketPdf(req, orderNumber);
      res.success(data, 'Ticket PDF fetched successfully');
    } catch (error) {
      logger.error(
        {
          type: 'pdf_generation_failed',
          module: 'external',
          operation: 'getTicketPdf',
          partnerId,
          orderNumber,
          err: error,
        },
        'PDF generation failed',
      );
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'getTicketPdf',
        partnerId,
        orderNumber,
      });
      next(error);
    }
  }

  async getReservationDetails(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params as { reservation_id: string };
      const reservationId = reservation_id;
      const data = await bookingService.getReservationDetails(req, reservationId);
      res.success(data, 'Reservation details fetched successfully');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'getReservationDetails',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async paymentCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await paymentService.handleUpgCallback(req, res);
    } catch (error) {
      secureLogger.error(
        {
          type: 'external_booking_failed',
          module: 'external',
          operation: 'paymentCallback',
          err: error,
        },
        'External booking failed',
      );
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'paymentCallback',
      });
      next(error);
    }
  }

  async payment(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const reservationId = String(req.params['reservation_id'] ?? '').trim();

    try {
      const isAddonPayment =
        String(req.body?.payment_type ?? '')
          .trim()
          .toLowerCase() === 'addons';

      if (
        !reservationId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)
      ) {
        logger.warn(
          {
            type: 'external_booking_validation_failed',
            module: 'external',
            operation: 'payment',
            partnerId: req.distributor?.id,
            field: 'reservation_id',
          },
          'External booking validation failed',
        );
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

      res.success(data, isAddonPayment ? 'Add-on payment initiated' : 'Payment initiated');
    } catch (error) {
      secureLogger.error(
        {
          type: 'external_booking_failed',
          module: 'external',
          operation: 'payment',
          partnerId: Number(req.distributor?.id),
          reservationId,
          err: error,
        },
        'External booking failed',
      );
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'payment',
        partnerId: Number(req.distributor?.id),
        reservationId,
      });
      next(error);
    }
  }

  async releaseReservationSeats(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.body as { reservation_id: string };
      const data = await bookingService.releaseReservationSeats(req, reservation_id);
      res.success(data, 'Reservation seats released successfully');
    } catch (error) {
      void capturePosthogException(error, {
        module: 'external',
        source: 'booking.controller',
        operation: 'releaseReservationSeats',
        partnerId: Number(req.distributor?.id),
      });
      next(error);
    }
  }

  async refundBooking(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { order_number } = req.body as { order_number: string };
      const data = await bookingService.refundBooking(req, order_number);
      res.success(data, 'Refund Successful');
    } catch (error) {
      next(error);
    }
  }
}
