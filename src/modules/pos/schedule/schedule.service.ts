import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

import { ProductTimeSlot } from './schedule.types';
import { formatDate, formatTimeToString } from '@/utils/commonFunctions';
import { GetSchedulesResponse } from '@/modules/dashboard/scheduler/scheduler.types';
import moment from 'moment';

export class ScheduleService {
  async getAllSchedules(
    user: AuthenticatedRequest['user'],
    page: number,
    limit: number,
  ): Promise<GetSchedulesResponse> {
    const { organization } = user.data_scope;
    const currentDate = new Date();

    // Get all schedules to extract distinct dates
    const allSchedules = await prisma.schedule.findMany({
      where: {
        date: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        date: true,
        days_of_week: true,
      },
      orderBy: {
        date: 'asc',
      },
    });

    // Get distinct dates by creating a Map (using date string as key)
    const distinctDatesMap = new Map<string, { id: string; date: Date; days_of_week: string }>();
    allSchedules.forEach(schedule => {
      if (!schedule.id || !schedule.date) return;
      const dateKey = schedule.date.toISOString().split('T')[0]; // Use date as key (YYYY-MM-DD)
      if (dateKey && !distinctDatesMap.has(dateKey)) {
        distinctDatesMap.set(dateKey, {
          id: schedule.id,
          date: schedule.date,
          days_of_week: schedule.days_of_week ?? '',
        });
      }
    });

    // Convert map to array and sort by date
    const distinctSchedules = Array.from(distinctDatesMap.values()).sort(
      (a, b) => a.date.getTime() - b.date.getTime(),
    );

    const totalCount = distinctSchedules.length;
    let totalPages = Math.ceil(totalCount / limit);

    // Apply pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedSchedules = distinctSchedules.slice(startIndex, endIndex);

    const org = await prisma.organization.findFirst({
      where: {
        id: organization,
      },
      select: {
        date_format: true,
      },
    });

    const dateFormat = org?.date_format;

    let formattedSchedules = paginatedSchedules.map(schedule => {
      return {
        id: schedule.id,
        date: formatDate(schedule.date, dateFormat ?? 'DD/MM/YYYY'),
        day_of_week: schedule.days_of_week,
      };
    });

    // let actualTotalCount = totalCount;

    // If no schedules, add dummy data
    // if (formattedSchedules.length === 0 && totalCount === 0) {
    //   const today = new Date();
    //   const endDate = new Date(today);
    //   endDate.setDate(today.getDate() + 90);

    //   // Generate all dummy dates
    //   const allDummyDates: Array<{ id: string; date: Date; day_of_week: string }> = [];
    //   for (let date = new Date(today); date <= endDate; date.setDate(date.getDate() + 1)) {
    //     allDummyDates.push({
    //       id: `dummy-schedule-${date.getTime()}`,
    //       date: new Date(date),
    //       day_of_week: date.toLocaleDateString('en-US', { weekday: 'long' }),
    //     });
    //   }

    //   // Apply pagination to dummy data
    //   const startIndex = (page - 1) * limit;
    //   const endIndex = startIndex + limit;
    //   const paginatedDummyDates = allDummyDates.slice(startIndex, endIndex);

    //   formattedSchedules = paginatedDummyDates.map(item => ({
    //     id: item.id,
    //     date: formatDate(item.date, dateFormat ?? 'DD/MM/YYYY'),
    //     day_of_week: item.day_of_week,
    //   }));

    //   // Calculate total pages based on dummy data (90 days)
    //   actualTotalCount = allDummyDates.length;
    //   totalPages = Math.ceil(actualTotalCount / limit);
    // }

    return {
      schedules: formattedSchedules,
      currentPage: page,
      totalPages: totalPages,
      pageSize: limit,
    };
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

    const formatted = moment(date).format('YYYY-MM-DD');

    // const schedules = await prisma.schedule.findMany({
    //   where: {
    //     product_id: product_id,
    //     date: date,
    //     is_active: true,
    //     price_card: {
    //       priceCardClasses: {
    //         some: {
    //           ticket_class_id: class_id,
    //           priceCardTicketTypes: {
    //             some: {
    //               ticket_type_id: type_id,
    //             },
    //           },
    //         },
    //       },
    //     },
    //   },
    //   select: {
    //     id: true,
    //     price_card_id: true,
    //     product_time_slot: {
    //       select: {
    //         time_slot_range: {
    //           select: {
    //             id: true,
    //             start_time: true,
    //             end_time: true,
    //           },
    //         },
    //       },
    //     },
    //     price_card: {
    //       select: {
    //         priceCardClasses: {
    //           where: {
    //             ticket_class_id: class_id,
    //           },
    //           select: {
    //             price_card_id: true,
    //             priceCardTicketTypes: {
    //               where: {
    //                 ticket_type_id: type_id,
    //               },
    //               select: {
    //                 ticket_type_id: true,
    //                 price: true,
    //               },
    //             },
    //           },
    //         },
    //       },
    //     },
    //   },
    // });

    //     const schedules = await prisma.$queryRaw<
    //   {
    //     id: string;
    //     price_card_id: string | null;
    //     time_slot_range_id: number;
    //     start_time: string;
    //     end_time: string;
    //     ticket_type_id: string;
    //     price: number;
    //   }[]
    // >`
    // SELECT DISTINCT
    //   s.id,
    //   s.price_card_id,
    //   tsr.id AS time_slot_range_id,
    //   tsr.start_time,
    //   tsr.end_time,
    //   pctt.ticket_type_id,
    //   pctt.price
    // FROM schedule s
    // JOIN price_card pc
    //   ON pc.id = s.price_card_id
    // JOIN price_card_class pcc
    //   ON pcc.price_card_id = pc.id
    // JOIN price_card_ticket_types pctt
    //   ON pctt.price_card_class_id = pcc.id
    // JOIN product_time_slot pts
    //   ON pts.id = s.time_slots
    // JOIN time_slot_range tsr
    //   ON tsr.id = pts.time_slot_range_id
    // WHERE s.product_id = ${product_id}
    //   AND s.is_active = true
    //   AND pcc.ticket_class_id = ${class_id}
    //   AND pctt.ticket_type_id = ${type_id}
    //   AND DATE(s.date) = ${formatted};
    // `;

    const schedules = await prisma.$queryRaw<
      {
        schedule_id: string;
        price_card_id: string | null;

        time_slot_range_id: number;
        start_time: string;
        end_time: string;

        ticket_class_id: string;
        ticket_class_name: string;

        ticket_type_id: string;
        ticket_type_name: string;

        price: number;
      }[]
    >`
SELECT DISTINCT
  s.id AS schedule_id,
  s.price_card_id,

  tsr.id AS time_slot_range_id,
  tsr.start_time,
  tsr.end_time,

  tc.id AS ticket_class_id,
  tc.name AS ticket_class_name,

  tt.id AS ticket_type_id,
  tt.name AS ticket_type_name,

  pctt.price
FROM schedule s
JOIN price_card pc
  ON pc.id = s.price_card_id
JOIN price_card_class pcc
  ON pcc.price_card_id = pc.id
JOIN ticket_class tc
  ON tc.id = pcc.ticket_class_id
JOIN price_card_ticket_types pctt
  ON pctt.price_card_class_id = pcc.id
JOIN ticket_type tt
  ON tt.id = pctt.ticket_type_id
JOIN product_time_slot pts
  ON pts.id = s.time_slots
JOIN time_slot_range tsr
  ON tsr.id = pts.time_slot_range_id
WHERE s.product_id = ${product_id}
  AND s.is_active = true
  AND pcc.ticket_class_id = ${class_id}
  AND pctt.ticket_type_id = ${type_id}
  AND DATE(s.date) = ${formatted};
`;

    // console.log('schedules====>', schedules);

    const productTimeSlots = schedules.map(schedule => {
      return {
        id: schedule.schedule_id,
        start_time: formatTimeToString(new Date(schedule.start_time)),
        end_time: formatTimeToString(new Date(schedule.end_time)),
        price_card_id: schedule.price_card_id,
        price: schedule.price,
        ticket_class_id: schedule.ticket_class_id,
        ticket_type_id: schedule.ticket_type_id,
        ticket_class_name: schedule.ticket_class_name,
        ticket_type_name: schedule.ticket_type_name,
      };
    });

    // const filteredProductTimeSlots = productTimeSlots.filter(
    //   timeSlot => timeSlot.price !== null,
    // ) as unknown as ProductTimeSlot[];

    return productTimeSlots as unknown as ProductTimeSlot[];
  }
}
