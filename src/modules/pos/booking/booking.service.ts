import { prisma } from '@/config/prisma';

interface UpsertReservationPayload {
  reservation_id?: number;
  customer_name: string;
  email: string;
  phone: string;
  reservation_items: ReservationItem[];
}

interface ReservationItem {
  product_id: string;
  schedule_id: string;
  ticket_type_id: string;
  ticket_class_id: string;
  quantity: number;
}

export class BookingService {
  async upsertReservation(data: UpsertReservationPayload): Promise<any> {
    if (data.reservation_id) {
      await prisma.reservation.findFirst({
        where: {
          id: Number(data.reservation_id),
        },
      });
    } else {
    }
  }

  async cancelReservation(id: string): Promise<any> {
    console.log('cancelReservation', id);
  }
}
