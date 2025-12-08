import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

import { ProductTimeSlot, Schedule } from './schedule.types';
import { formatDate } from '@/utils/commonFunctions';

export class ScheduleService {
  async getAllSchedules(user: AuthenticatedRequest['user']): Promise<Schedule[]> {
    const { organization } = user.data_scope;
    const currentDate = new Date();
    const schedules = await prisma.schedule.findMany({
      where: {
        date: {
          gte: currentDate,
        },
      },
      distinct: ['date'],
      select: {
        id: true,
        date: true,
        days_of_week: true,
      },
      orderBy: {
        date: 'asc',
      },
    });

    const org = await prisma.organization.findFirst({
      where: {
        id: organization,
      },
      select: {
        date_format: true,
      },
    });

    const dateFormat = org?.date_format;

    const formattedSchedules = schedules.map(schedule => {
      return {
        id: schedule.id,
        date: formatDate(schedule.date, dateFormat ?? 'DD/MM/YYYY'),
        day_of_week: schedule.days_of_week,
      };
    });
    return formattedSchedules;
  }

  async getProductTimeSlots(
    product_id: number,
    class_id: string,
    type_id: string,
    date: Date,
  ): Promise<ProductTimeSlot[]> {
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: product_id,
        is_deleted: false,
      },
    });

    if (!existingProduct) {
      throw new Error('Product not found');
    }

    const schedules = await prisma.schedule.findMany({
      where: {
        product_id: product_id,
        date: date,
        is_active: true,
        price_card: {
          priceCardClasses: {
            some: {
              ticket_class_id: class_id,
              priceCardTicketTypes: {
                some: {
                  ticket_type_id: type_id,
                },
              },
            },
          },
        },
      },
      select: {
        id: true,
        price_card_id: true,
        product_time_slot: {
          select: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
        price_card: {
          select: {
            priceCardClasses: {
              // where: {
              //   ticket_class_id: class_id,
              // },

              select: {
                price_card_id: true,
                priceCardTicketTypes: {
                  // where: {
                  //   ticket_type_id: type_id,
                  // },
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

    const productTimeSlots = schedules.map(schedule => {
      const classData = schedule.price_card?.priceCardClasses.find(
        c => c.price_card_id === class_id,
      );

      const typeData = classData?.priceCardTicketTypes.find(t => t.ticket_type_id === type_id);

      return {
        id: schedule.id,
        start_time: schedule.product_time_slot.time_slot_range.start_time,
        end_time: schedule.product_time_slot.time_slot_range.end_time,
        price_card_id: schedule.price_card_id,
        price: typeData?.price ?? null,
      };
    });

    const filteredProductTimeSlots = productTimeSlots.filter(
      timeSlot => timeSlot.price !== null,
    ) as unknown as ProductTimeSlot[];

    return filteredProductTimeSlots;
  }
}
