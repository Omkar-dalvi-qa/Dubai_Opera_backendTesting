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

    const transaction = await prisma.$transaction(async tx => {
      let final_reservation_id = null;
      let expire_date = null;
      if (data.reservation_id) {
        const existingReservation = await tx.reservation.findFirst({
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

        final_reservation_id = existingReservation.id;
        expire_date = existingReservation.expires_at;
        await tx.reservation.update({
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

        final_reservation_id = newReservation.id;
        expire_date = newReservation.expires_at;
      }

      if (data.reservation_item) {
        const item = data.reservation_item;
        const unitPrice = await getPrice(
          item.schedule_id,
          item.ticket_class_id,
          item.ticket_type_id,
        );

        const totalPrice = unitPrice ?? 0 * item.quantity;

        await tx.reservation_item.upsert({
          where: {
            reservation_item_unique: {
              reservation_id: final_reservation_id,
              schedule_id: item.schedule_id,
              product_id: Number(item.product_id),
              ticket_class_id: item.ticket_class_id,
              ticket_type_id: item.ticket_type_id,
            },
          },
          update: {
            quantity: item.quantity,
            unit_price: unitPrice,
            total_price: totalPrice,
            is_deleted: item.is_deleted,
          },
          create: {
            reservation_id: final_reservation_id,
            schedule_id: item.schedule_id,
            product_id: Number(item.product_id),
            ticket_class_id: item.ticket_class_id,
            ticket_type_id: item.ticket_type_id,
            quantity: item.quantity,
            unit_price: unitPrice,
            total_price: totalPrice,
            is_deleted: item.is_deleted,
          },
        });
      }

      return {
        reservation_id: final_reservation_id,
        expire_date: expire_date,
        time_to_expire: expire_date ? new Date(expire_date.getTime()) : null,
      };
    });

    return transaction;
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

    const updatedReservation = await prisma.reservation.update({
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

    return {
      reservation_id: updatedReservation.id,
      expire_date: updatedReservation.expires_at,
    };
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

    await prisma.$transaction(async tx => {
      await tx.reservation_item.updateMany({
        where: {
          reservation_id: existingReservation.id,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      await tx.reservation.update({
        where: { id: existingReservation.id },
        data: {
          status: reservation_status.CANCELLED,
          is_active: false,
        },
      });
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
