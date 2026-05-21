import { prisma } from '@/config/prisma';
import { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';

const bookingService = new BookingService();

export class AddonService {
  async getValidReservationAddons(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const { reservation_id } = req.params as { reservation_id: string };

    if (!reservation_id) {
      throw new Error('Reservation is required'); 
    }

    const reservationId = String(reservation_id ?? '').trim();
    // if (!reservationId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)) {
    //   throw new Error('Invalid reservation ID');
    // }

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: { gt: new Date() },
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
      },
      select: { id: true },
    });

    if (!reservation) {
      throw new Error(
        'Reservation was not found, has expired, or does not belong to this distributor',
      );
    }

    return await bookingService.getAddons(reservationId);
  }
}
