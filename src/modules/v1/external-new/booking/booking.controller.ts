import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from './booking.service';
import { PaymentService } from '@/modules/v1/payment/payment.service';
import { AppError } from '@/middleware/errorHandler';
import { ReserveNewPayload, ReservePayload } from './booking.types';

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
      res.success(data, 'Checkout completed');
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
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionId = Number(transaction_id);
      const data = await bookingService.getTicketPdf(req, transactionId);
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
}
