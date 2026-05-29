import { prisma } from '@/config/prisma';
import { RedeemBookingsPayload } from './scanner.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class ScannerService {
  async getBookingDetails(req: AuthenticatedRequest) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    return{}
  }
  async redeemBookings(req: AuthenticatedRequest) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    const payload = req.body as RedeemBookingsPayload;

    const booking_record = await prisma.booking_record.findMany({
      where: {
        transaction_id: payload.transaction_id,
        business_unit_id: payload.business_unit_id,
        product_id: payload.product_id,
        is_deleted: false,
        is_active: true,
        id: { in: payload.booking_ids },
      },
    });

    if (booking_record.length === 0) {
      throw new Error('Booking records not found');
    }

    if (booking_record.length !== payload.booking_ids.length) {
      throw new Error('Some booking records not found');
    }

    await prisma.booking_record.updateMany({
      where: {
        id: { in: payload.booking_ids },
      },
      data: { is_redeemed: true, redeemed_at: new Date() },
    });

    return {
      success: true,
      message: 'Bookings redeemed successfully',
      data: booking_record,
    };
  }
}
