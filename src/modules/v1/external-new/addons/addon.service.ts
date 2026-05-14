import { prisma } from '@/config/prisma';
import { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';

const bookingService = new BookingService();

export class AddonService {
  async getHealth() {
    return {
      module: 'addons',
      status: 'ok',
    };
  }

  async getValidReservationAddons(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const { reservation_id } = req.params as { reservation_id: string };

    if (!reservation_id) {
      throw new Error('Reservation is required');
    }

    const reservationId = Number(reservation_id);
    if (!Number.isFinite(reservationId) || reservationId <= 0) {
      throw new Error('Invalid reservation ID');
    }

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
