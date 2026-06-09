import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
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

  async getTransactions(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as {
        start_date?: string;
        end_date?: string;
        page?: string;
        limit?: string;
        payment_status?: string;
      };
      const data = await bookingService.getTransactions(req, {
        start_date: String(q.start_date),
        end_date: String(q.end_date),
        page: q.page != null ? Number(q.page) : undefined,
        limit: q.limit != null ? Number(q.limit) : undefined,
        payment_status: q.payment_status as any,
      });
      res.success(data, 'Transactions fetched successfully');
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
      const transactionId = transaction_id;
      const data = await bookingService.getBookingDetailsByTransactionId(req, transactionId);
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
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
      next(error);
    }
  }

  async redeemBookings(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.redeemBookings(req);
      res.success(data, 'Bookings redeemed successfully');
    } catch (error) {
      next(error);
    }
  }

  async getTicketPdf(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { order_number } = req.params as { order_number: string };
      const orderNumber = order_number;
      const data = await bookingService.getTicketPdf(req, orderNumber);
      res.success(data, 'Ticket PDF fetched successfully');
    } catch (error) {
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
      next(error);
    }
  }

  async payment(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const reservationId = String(req.params['reservation_id'] ?? '').trim();
      if (
        !reservationId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)
      ) {
        res.fail('reservation_id must be a valid UUID', 400);
        return;
      }
      if (!req.body?.payment_mode_id) {
        res.fail('payment_mode_id is required', 400);
        return;
      }
      // if (!req.body?.emaarCustomerId) {
      //   res.fail('emaarCustomerId is required', 400);
      //   return;
      // }
      const distributorId = req.distributor?.id;
      if (!distributorId) {
        throw new AppError('Unauthorized', 401);
      }
      const data = await paymentService.upgPaymentForReservation(req, reservationId, {
        emaar_customer_id: (req.body as any)?.emaarCustomerId,
        customer_name: (req.body as any)?.customer_name,
        email: (req.body as any)?.email,
        phone: (req.body as any)?.phone,
        payment_mode_id: req.body?.payment_mode_id,
        user_id: distributorId,
        encrypted_card: (req.body as any)?.encrypted_upg ?? (req.body as any)?.encrypted_card,
        channel: 'web',
      });
      res.success(data, 'Payment initiated');
    } catch (error) {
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
      next(error);
    }
  }
}
