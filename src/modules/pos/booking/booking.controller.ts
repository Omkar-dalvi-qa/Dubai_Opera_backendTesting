import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { BookingService } from '@/modules/pos/booking/booking.service';
import { Response } from 'express';

const bookingService = new BookingService();

export class BookingController {
  async upsertReservation(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body;
      const reservation = await bookingService.upsertReservation(payload);
      res.success(reservation, 'Reservation created successfully');
    } catch (error) {
      console.log('upsertReservation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async cancelReservation(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      // const reservation = await bookingService.cancelReservation(req.params.id);
      // res.success(reservation, 'Reservation cancelled successfully');
    } catch (error) {
      console.log('cancelReservation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
