import { prisma } from '@/config/prisma';
import { reservation_status } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { CreateTransactionPayload, UpsertReservationPayload } from './booking.types';

const getPrice = async (scheduleId: string, ticketClassId: string, ticketTypeId: string) => {
  const schedule = await prisma.schedule.findFirst({
    where: {
      id: scheduleId,
      is_active: true,
    },
    select: {
      price_card: {
        select: {
          priceCardClasses: {
            select: {
              ticket_class_id: true,
              priceCardTicketTypes: {
                select: {
                  ticket_type_id: true,
                  price: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return (
    schedule?.price_card?.priceCardClasses
      .find(card => card.ticket_class_id === ticketClassId)
      ?.priceCardTicketTypes.find(tt => tt.ticket_type_id === ticketTypeId)?.price ?? 0
  );
};

export class BookingService {
  async upsertReservation(
    user: AuthenticatedRequest['user'],
    data: UpsertReservationPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const { organization } = user.data_scope;

    if (data.reservation_id) {
      const existingReservation = await prisma.reservation.findFirst({
        where: {
          id: Number(data.reservation_id),
          is_deleted: false,
          is_active: true,
          expires_at: {
            gt: currentDate,
          },
        },
      });

      if (!existingReservation) {
        throw new Error('Reservation not found or expired');
      }

      await prisma.reservation.update({
        where: {
          id: existingReservation.id,
        },
        data: {
          customer_name: data.customer_name,
          email: data.email,
          phone: data.phone,
          user_id: user.id,
        },
      });

      await prisma.reservation_item.deleteMany({
        where: {
          reservation_id: existingReservation.id,
          is_deleted: false,
          is_active: true,
        },
      });

      if (data.reservation_items.length > 0) {
        for (const item of data.reservation_items) {
          const unitPrice = await getPrice(
            item.schedule_id,
            item.ticket_class_id,
            item.ticket_type_id,
          );
          await prisma.reservation_item.create({
            data: {
              reservation_id: existingReservation.id,
              schedule_id: item.schedule_id,
              product_id: Number(item.product_id),
              ticket_class_id: item.ticket_class_id,
              ticket_type_id: item.ticket_type_id,
              quantity: item.quantity,
              unit_price: unitPrice,
            },
          });
        }
      }
    } else {
      const orgRecord = await prisma.organization.findFirst({
        where: {
          id: organization,
          is_deleted: false,
          is_active: true,
        },
        select: {
          reservation_expire_duration_mins: true,
        },
      });

      if (!orgRecord) {
        throw new Error('Organization not found');
      }

      const newReservation = await prisma.reservation.create({
        data: {
          customer_name: data.customer_name,
          email: data.email,
          phone: data.phone,
          expires_at: new Date(
            currentDate.getTime() + (orgRecord.reservation_expire_duration_mins ?? 0) * 60000,
          ),
          user_id: user.id,
        },
      });

      if (data.reservation_items.length > 0) {
        for (const item of data.reservation_items) {
          const unitPrice = await getPrice(
            item.schedule_id,
            item.ticket_class_id,
            item.ticket_type_id,
          );

          await prisma.reservation_item.create({
            data: {
              reservation_id: newReservation.id,
              schedule_id: item.schedule_id,
              product_id: Number(item.product_id),
              ticket_class_id: item.ticket_class_id,
              ticket_type_id: item.ticket_type_id,
              quantity: item.quantity,
              unit_price: unitPrice,
            },
          });
        }
      }
    }
  }

  async holdReservation(user: AuthenticatedRequest['user'], reservationId: number): Promise<any> {
    const currentDate = new Date();
    const { organization } = user.data_scope;
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        hold_count: true,
        expires_at: true,
        created_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired');
    }

    const orgRecord = await prisma.organization.findFirst({
      where: {
        id: organization,
        is_deleted: false,
        is_active: true,
      },
      select: {
        reservation_hold_duration_mins: true,
      },
    });

    if (!orgRecord) {
      throw new Error('Organization not found');
    }

    await prisma.reservation.update({
      where: { id: existingReservation.id },
      data: {
        status: reservation_status.ON_HOLD,
        hold_count: {
          increment: 1,
        },
        expires_at: {
          set: new Date(
            existingReservation.created_at.getTime() +
              (orgRecord.reservation_hold_duration_mins ?? 0) * 60000,
          ),
        },
      },
    });
  }

  async cancelReservation(reservationId: number): Promise<any> {
    const currentDate = new Date();
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        hold_count: true,
        expires_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired or already cancelled');
    }

    await prisma.reservation.update({
      where: { id: existingReservation.id },
      data: {
        status: reservation_status.CANCELLED,
        is_active: false,
      },
    });
  }

  async createTransaction(
    user: AuthenticatedRequest['user'],
    reservationId: number,
    payload: CreateTransactionPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const { currency_id } = user.token_record;
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation not found or expired or already cancelled');
    }

    let customerId = null;
    const existingCustomer = await prisma.customer.findFirst({
      where: {
        email: existingReservation.email,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingCustomer) {
      const newCustomer = await prisma.customer.create({
        data: {
          email: existingReservation.email,
          phone: existingReservation.phone,
          name: existingReservation.customer_name ?? '',
        },
      });
      customerId = newCustomer.id;
    } else {
      customerId = existingCustomer.id;
    }

    await prisma.transaction_master.create({
      data: {
        reservation_id: reservationId,
        user_id: user.id,
        customer_id: customerId,
        payment_mode_id: payload.payment_mode_id,
        terminal_id: payload.terminal_id,
        currency_id: currency_id,
        sub_total: existingReservation.sub_total,
        tax_amount: existingReservation.tax_amount,
        discount_amount: existingReservation.discount_amount,
        grand_total: existingReservation.grand_total,
        payment_date: currentDate,
        payment_notes: payload.payment_notes,
      },
    });
  }
}
