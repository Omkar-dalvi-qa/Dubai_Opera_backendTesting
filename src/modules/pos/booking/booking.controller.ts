import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { BookingService } from '@/modules/pos/booking/booking.service';
import { Response } from 'express';

const bookingService = new BookingService();

export class BookingController {
  async upsertReservation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body;
      const reservation = await bookingService.upsertReservation(req.user, payload);
      res.success(reservation, 'Reservation created successfully');
    } catch (error) {
      console.log('upsertReservation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
  async holdReservation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.holdReservation(req.user, Number(id));
      res.success(reservation, 'Reservation held successfully');
    } catch (error) {
      console.log('holdReservation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async cancelReservation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.cancelReservation(Number(id));
      res.success(reservation, 'Reservation cancelled successfully');
    } catch (error) {
      console.log('cancelReservation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTransaction(req: AuthenticatedRequest, res: Response): Promise<void> {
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getBookingDetails(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { transaction_id } = req.params;
      const transaction = await bookingService.getBookingDetails(String(transaction_id));
      res.success(transaction, 'Transaction details fetched successfully');
    } catch (error) {
      console.log('getBookingDetails error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getAddons(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const addons = await bookingService.getAddons(Number(reservation_id));
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('getAddons error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
