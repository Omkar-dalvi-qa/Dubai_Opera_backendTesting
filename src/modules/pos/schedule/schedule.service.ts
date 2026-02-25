import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

import {
  ProductTimeSlot,
  CourseDetails,
  CourseSession,
  PrivateSessionConfigItem,
} from './schedule.types';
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

    const formatted = moment(currentDate).format('YYYY-MM-DD');

    const allSchedules = await prisma.$queryRaw<
      {
        id: number;
        date: Date;
        days_of_week: string | null;
      }[]
    >`
      SELECT
        id,
        date,
        days_of_week
      FROM schedule
      WHERE date >= ${formatted}::date
      ORDER BY date ASC
    `;

    // Get distinct dates by creating a Map (using date string as key)
    const distinctDatesMap = new Map<string, { id: number; date: Date; days_of_week: string }>();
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
        date: formatDate(schedule.date, dateFormat ?? 'dd/MM/yyyy'),
        day_of_week: schedule.days_of_week,
      };
    });

    return {
      schedules: formattedSchedules,
      currentPage: page,
      totalPages: totalPages,
      pageSize: limit,
    };
  }

  async getProductTimeSlots(
    product_id: number,
    class_id: number,
    type_id: number,
    date: Date,
  ): Promise<{
    timeSlots: ProductTimeSlot[];
    courseDetails: CourseDetails | null;
    privateSessionConfigs: PrivateSessionConfigItem[];
  }> {
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: product_id,
        is_deleted: false,
      },
      select: {
        id: true,
        product_type: true,
        private_sessions: true,
        location_id: true,
        business_unit_id: true,
      },
    });

    if (!existingProduct) {
      throw new Error('Product was not found');
    }

    // PRIVATE_SESSION (legacy): return only configs with price (no time slots)
    if (existingProduct.product_type === 'PRIVATE_SESSION') {
      const configs = await prisma.private_session_config.findMany({
        where: {
          parent_product_id: product_id,
          is_deleted: false,
          is_active: true,
        },
        include: {
          linked_product: {
            select: { id: true, name: true },
          },
          price_card: {
            select: {
              id: true,
              priceCardClasses: {
                where: { ticket_class_id: class_id },
                select: {
                  priceCardTicketTypes: {
                    where: { ticket_type_id: type_id },
                    select: { price: true },
                  },
                },
              },
            },
          },
        },
      });

      let currency: { id: number; name: string; code: string; symbol: string } | null = null;
      if (existingProduct.location_id) {
        const location = await prisma.location.findFirst({
          where: { id: existingProduct.location_id, is_deleted: false },
          select: {
            country: {
              select: {
                currency: {
                  select: { id: true, name: true, code: true, symbol: true },
                },
              },
            },
          },
        });
        currency = location?.country?.currency ?? null;
      } else if (existingProduct.business_unit_id) {
        const businessUnit = await prisma.business_unit.findFirst({
          where: { id: existingProduct.business_unit_id, is_deleted: false },
          select: {
            locations: {
              take: 1,
              select: {
                country: {
                  select: {
                    currency: {
                      select: { id: true, name: true, code: true, symbol: true },
                    },
                  },
                },
              },
            },
          },
        });
        currency = businessUnit?.locations?.[0]?.country?.currency ?? null;
      }

      const privateSessionConfigs: PrivateSessionConfigItem[] = configs.map(c => {
        const priceCardClass = c.price_card?.priceCardClasses?.[0];
        const priceCardTicketType = priceCardClass?.priceCardTicketTypes?.[0];
        const price = priceCardTicketType?.price ? Number(priceCardTicketType.price) : null;
        return {
          id: c.id,
          linked_product_id: c.linked_product_id,
          linked_product_name: c.linked_product?.name ?? null,
          pricing_type: c.pricing_type,
          min_duration: c.min_duration ?? null,
          max_duration: c.max_duration ?? null,
          min_enrollment: c.min_enrollment,
          max_enrollment: c.max_enrollment,
          price_card_id: c.price_card_id,
          price,
          currency,
        };
      });

      return {
        timeSlots: [],
        courseDetails: null,
        privateSessionConfigs,
      };
    }

    let courseDetails: CourseDetails | null = null;
    if (existingProduct.product_type === 'COURSE') {
      const courseProduct = await prisma.product.findFirst({
        where: { id: product_id, is_deleted: false },
        select: {
          description: true,
          min_age: true,
          max_age: true,
          skill_level: true,
          prerequisites: true,
          format: true,
          learning_objectives: true,
          materials_included: true,
          materials_required: true,
          accessibility_notes: true,
          is_virtual: true,
          meeting_link: true,
          meeting_platform: true,
          max_capacity: true,
          instructor_notes: true,
          participant_notes: true,
          start_date: true,
          end_date: true,
          registration_start: true,
          registration_end: true,
          total_days: true,
          course_type: true,
          days_of_week: true,
          location_id: true,
          business_unit_id: true,
        },
      });

      const courseSessions = await prisma.course_session.findMany({
        where: {
          product_id: product_id,
          is_deleted: false,
          is_active: true,
        },
        include: {
          time_slot: {
            select: {
              id: true,
              start_time: true,
              end_time: true,
            },
          },
          attribute: {
            select: {
              id: true,
              value: true,
            },
          },
        },
        orderBy: {
          id: 'asc',
        },
      });

      const formattedCourseSessions: CourseSession[] = courseSessions.map(session => ({
        id: session.id,
        time_slot_id: session.time_slot_id,
        time_slot:
          session.time_slot && session.time_slot.start_time && session.time_slot.end_time
            ? {
                id: session.time_slot.id,
                start_time: formatTimeToString(session.time_slot.start_time) || '',
                end_time: formatTimeToString(session.time_slot.end_time) || '',
              }
            : null,
        attribute_id: session.attribute_id,
        attribute: session.attribute
          ? {
              id: session.attribute.id,
              name: session.attribute.value,
              value: session.attribute.value,
            }
          : null,
        instructor_id: session.instructor_id,
        session_dates: session.session_dates
          .map(d => d.toISOString().split('T')[0])
          .filter((d): d is string => !!d),
        days_of_week: session.days_of_week,
        is_active: session.is_active,
      }));

      const coursePricing = await prisma.course_pricing.findMany({
        where: {
          product_id: product_id,
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
          days_per_week: true,
          session_count: true,
          pricing_type: true,
          price_card_id: true,
          price_card: {
            select: {
              priceCardClasses: {
                where: {
                  ticket_class_id: class_id,
                },
                select: {
                  priceCardTicketTypes: {
                    where: {
                      ticket_type_id: type_id,
                    },
                    select: {
                      price: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: {
          days_per_week: 'asc',
        },
      });

      let currency = null;
      if (courseProduct?.location_id) {
        const location = await prisma.location.findFirst({
          where: { id: courseProduct.location_id, is_deleted: false },
          select: {
            country: {
              select: {
                currency: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    symbol: true,
                  },
                },
              },
            },
          },
        });
        currency = location?.country?.currency || null;
      } else if (courseProduct?.business_unit_id) {
        const businessUnit = await prisma.business_unit.findFirst({
          where: { id: courseProduct.business_unit_id, is_deleted: false },
          select: {
            locations: {
              take: 1,
              select: {
                country: {
                  select: {
                    currency: {
                      select: {
                        id: true,
                        name: true,
                        code: true,
                        symbol: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });
        currency = businessUnit?.locations?.[0]?.country?.currency || null;
      }

      if (courseProduct) {
        courseDetails = {
          description: courseProduct.description,
          min_age: courseProduct.min_age,
          max_age: courseProduct.max_age,
          skill_level: courseProduct.skill_level,
          prerequisites: courseProduct.prerequisites ?? [],
          format: courseProduct.format,
          learning_objectives: courseProduct.learning_objectives ?? [],
          materials_included: courseProduct.materials_included ?? [],
          materials_required: courseProduct.materials_required ?? [],
          accessibility_notes: courseProduct.accessibility_notes,
          is_virtual: courseProduct.is_virtual ?? false,
          meeting_link: courseProduct.meeting_link,
          meeting_platform: courseProduct.meeting_platform,
          max_capacity: courseProduct.max_capacity,
          instructor_notes: courseProduct.instructor_notes,
          participant_notes: courseProduct.participant_notes,
          start_date: courseProduct.start_date ? courseProduct.start_date.toISOString() : null,
          end_date: courseProduct.end_date ? courseProduct.end_date.toISOString() : null,
          registration_start: courseProduct.registration_start
            ? courseProduct.registration_start.toISOString()
            : null,
          registration_end: courseProduct.registration_end
            ? courseProduct.registration_end.toISOString()
            : null,
          total_days: courseProduct.total_days,
          course_type: courseProduct.course_type,
          days_of_week: courseProduct.days_of_week ?? [],
          courseSession: formattedCourseSessions,
          coursePricing: coursePricing.map(cp => {
            const priceCardClass = cp.price_card?.priceCardClasses?.[0];
            const priceCardTicketType = priceCardClass?.priceCardTicketTypes?.[0];
            const price = priceCardTicketType?.price ? Number(priceCardTicketType.price) : null;

            return {
              id: cp.id,
              days_per_week: cp.days_per_week,
              session_count: cp.session_count,
              pricing_type: cp.pricing_type as 'WEEKLY' | 'SESSION_BASED' | null,
              price_card_id: cp.price_card_id,
              price: price,
              currency: currency
                ? {
                    id: currency.id,
                    name: currency.name,
                    code: currency.code,
                    symbol: currency.symbol,
                  }
                : null,
            };
          }),
        };
      }
    }

    const formatted = moment(date).format('YYYY-MM-DD');

    const schedules = await prisma.$queryRaw<
      {
        schedule_id: number;
        price_card_id: number | null;

        time_slot_range_id: number;
        start_time: string;
        end_time: string;

        ticket_class_id: number;
        ticket_class_name: string;

        ticket_type_id: number;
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
JOIN product p
  ON p.id = s.product_id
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
  AND (
        p.product_type = 'COURSE'
        OR DATE(s.date) = ${formatted}
      )
`;

    // console.log('schedules====>', schedules);

    // Extract schedule IDs and fetch capacity records
    const scheduleIds = schedules.map(s => Number(s.schedule_id));

    const capacityRecords = await prisma.schedule_capacity_record.findMany({
      where: {
        schedule_id: { in: scheduleIds },
        product_id: product_id,
        ticket_class_id: Number(class_id),
        is_deleted: false,
        is_active: true,
      },
      select: {
        schedule_id: true,
        remaining_capacity: true,
        reserved_capacity: true,
        sold_capacity: true,
        total_capacity: true,
      },
    });

    // Create a map for quick lookup: key = schedule_id
    const capacityMap = new Map(capacityRecords.map(r => [r.schedule_id, r]));

    const productTimeSlots = schedules.map(schedule => {
      const capacityRecord = capacityMap.get(schedule.schedule_id);

      // Calculate percentage filled and determine label
      let remaining: number | null = null;
      let percentFilled: number | null = null;

      if (capacityRecord) {
        const totalCapacity = capacityRecord.total_capacity;
        const reservedCapacity = capacityRecord.reserved_capacity ?? 0;
        const soldCapacity = capacityRecord.sold_capacity ?? 0;

        remaining = capacityRecord.remaining_capacity;

        if (totalCapacity !== null && totalCapacity > 0) {
          const filledCapacity = soldCapacity + reservedCapacity;
          percentFilled = Math.round((filledCapacity / totalCapacity) * 100);
        }
      }

      return {
        id: Number(schedule.schedule_id),
        start_time: formatTimeToString(new Date(schedule.start_time)),
        end_time: formatTimeToString(new Date(schedule.end_time)),
        price_card_id: schedule.price_card_id ? Number(schedule.price_card_id) : null,
        price: schedule.price,
        ticket_class_id: Number(schedule.ticket_class_id),
        ticket_type_id: Number(schedule.ticket_type_id),
        ticket_class_name: schedule.ticket_class_name,
        ticket_type_name: schedule.ticket_type_name,
        remaining: remaining,
        percent_filled: percentFilled,
      };
    });

    // When product has private_sessions, also return private session configs (so POS can show both tabs)
    let privateSessionConfigsFinal: PrivateSessionConfigItem[] = [];
    if (existingProduct.private_sessions === true) {
      const configs = await prisma.private_session_config.findMany({
        where: {
          parent_product_id: product_id,
          is_deleted: false,
          is_active: true,
        },
        include: {
          linked_product: {
            select: { id: true, name: true },
          },
          price_card: {
            select: {
              id: true,
              priceCardClasses: {
                where: { ticket_class_id: class_id },
                select: {
                  priceCardTicketTypes: {
                    where: { ticket_type_id: type_id },
                    select: { price: true },
                  },
                },
              },
            },
          },
        },
      });
      let currency: { id: number; name: string; code: string; symbol: string } | null = null;
      if (existingProduct.location_id) {
        const location = await prisma.location.findFirst({
          where: { id: existingProduct.location_id, is_deleted: false },
          select: {
            country: {
              select: {
                currency: {
                  select: { id: true, name: true, code: true, symbol: true },
                },
              },
            },
          },
        });
        currency = location?.country?.currency ?? null;
      } else if (existingProduct.business_unit_id) {
        const businessUnit = await prisma.business_unit.findFirst({
          where: { id: existingProduct.business_unit_id, is_deleted: false },
          select: {
            locations: {
              take: 1,
              select: {
                country: {
                  select: {
                    currency: {
                      select: { id: true, name: true, code: true, symbol: true },
                    },
                  },
                },
              },
            },
          },
        });
        currency = businessUnit?.locations?.[0]?.country?.currency ?? null;
      }
      privateSessionConfigsFinal = configs.map(c => {
        const priceCardClass = c.price_card?.priceCardClasses?.[0];
        const priceCardTicketType = priceCardClass?.priceCardTicketTypes?.[0];
        const price = priceCardTicketType?.price ? Number(priceCardTicketType.price) : null;
        return {
          id: c.id,
          linked_product_id: c.linked_product_id,
          linked_product_name: c.linked_product?.name ?? null,
          pricing_type: c.pricing_type,
          min_duration: c.min_duration ?? null,
          max_duration: c.max_duration ?? null,
          min_enrollment: c.min_enrollment,
          max_enrollment: c.max_enrollment,
          price_card_id: c.price_card_id,
          price,
          currency,
        };
      });
    }

    return {
      timeSlots: productTimeSlots as unknown as ProductTimeSlot[],
      courseDetails,
      privateSessionConfigs: privateSessionConfigsFinal,
    };
  }
}
