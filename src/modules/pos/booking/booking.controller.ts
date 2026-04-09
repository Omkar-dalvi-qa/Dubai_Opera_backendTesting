import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { BookingService } from '@/modules/pos/booking/booking.service';
import { NextFunction, Response } from 'express';

const bookingService = new BookingService();

export class BookingController {
  async upsertReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body;
      const reservation = await bookingService.upsertReservation(req.user, payload);
      res.success(reservation, 'Reservation created successfully');
    } catch (error) {
      console.log('upsertReservation error:', error);
      next(error);
    }
  }
  async holdReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.holdReservation(req.user, Number(id));
      res.success(reservation, 'Reservation held successfully');
    } catch (error) {
      console.log('holdReservation error:', error);
      next(error);
    }
  }

  async cancelReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.cancelReservation(Number(id));
      res.success(reservation, 'Reservation cancelled successfully');
    } catch (error) {
      console.log('cancelReservation error:', error);
      next(error);
    }
  }

  async createTransaction(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const payload = req.body;
      const transaction = await bookingService.createTransaction(
        req.user,
        Number(reservation_id),
        payload,
      );
      res.success(transaction, 'Transaction created successfully');
    } catch (error) {
      console.log('createTransaction error:', error);
      next(error);
    }
  }

  async getBookingDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params;
      const transaction = await bookingService.getBookingDetails(Number(transaction_id));
      res.success(transaction, 'Transaction details fetched successfully');
    } catch (error) {
      console.log('getBookingDetails error:', error);
      next(error);
    }
  }

  async getAddons(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const addons = await bookingService.getAddons(Number(reservation_id));
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('getAddons error:', error);
      next(error);
    }
  }

  async voidTransaction(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params;
      const payload = req.body;
      const transaction = await bookingService.voidTransaction(
        Number(transaction_id),
        req.user,
        payload,
      );
      res.success(transaction, 'Transaction voided successfully');
    } catch (error) {
      console.log('voidTransaction error:', error);
      next(error);
    }
  }

  async refundTransaction(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params;
      const transaction = await bookingService.refundTransaction(
        Number(transaction_id),
        req.user,
      );
      res.success(transaction, 'Transaction refunded successfully');
    } catch (error) {
      console.log('refundTransaction error:', error);
      next(error);
    }
  }

  async getAllTransactionDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = {
        ...req.query,
        selected_tab: req.params['selected_tab'] ?? req.query['selected_tab'],
      };
      const transaction = await bookingService.getAllTransactionsDetails(req.user, query);
      res.success(transaction, 'Transaction details fetched successfully');
    } catch (error) {
      console.log('getTransactionDetails error:', error);
      next(error);
    }
  }

  async getAllReservationDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = {
        ...req.query,
        selected_tab: req.params['selected_tab'] ?? req.query['selected_tab'],
      };
      const reservation = await bookingService.getAllReservationDetails(req.user, query);
      res.success(reservation, 'Reservation details fetched successfully');
    } catch (error) {
      console.log('getAllReservationDetails error:', error);
      next(error);
    }
  }

  async getReservationById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const reservation = await bookingService.getReservationById(Number(reservation_id));
      res.success(reservation, 'Reservation found successfully');
    } catch (error) {
      console.log('getReservationById error:', error);
      next(error);
    }
  }
}
