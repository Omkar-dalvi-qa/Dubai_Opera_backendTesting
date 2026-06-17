import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { product_type } from '@prisma/client';

import {
  ProductTimeSlot,
  CourseDetails,
  CourseSession,
  PrivateSessionConfigItem,
  ScheduleTicketVariant,
} from './schedule.types';
import { formatTimeToString } from '@/utils/commonFunctions';
import {
  formatScheduleDateYmd,
  formatScheduleWallDateYmd,
  formatScheduleWallTimeHm,
  isScheduleSlotAfterNow,
  nowInBusinessTimezone,
  resolveBusinessUnitTimezone,
  todayYmdInBusinessTimezone,
  utcBoundsForCalendarDayYmd,
} from '@/utils/business-timezone.helper';
import moment from 'moment';
import {
  buildSchedulePosAccessWhere,
  loadEventPricingsByScheduleIdForPos,
  resolveSchedulePosAccess,
  type EventPricingTicketRow,
} from '@/modules/v1/external-new/utils/schedule-sale-channel-access';

function buildEventOccurrencePricesFromRows(rows: EventPricingTicketRow[]): Array<{
  class_id: number;
  class_name: string;
  types: { type_id: number; type_name: string; price: number }[];
}> {
  const byClass = new Map<
    number,
    { class_name: string; types: Map<number, { type_name: string; price: number }> }
  >();

  for (const row of rows) {
    const classId = row.ticket_class?.id;
    const typeId = row.ticket_type?.id;
    if (!classId || !typeId) {
      continue;
    }

    const price = Number(row.price ?? 0);
    let classEntry = byClass.get(classId);
    if (!classEntry) {
      classEntry = { class_name: row.ticket_class!.name, types: new Map() };
      byClass.set(classId, classEntry);
    }

    const existing = classEntry.types.get(typeId);
    if (!existing || price < existing.price) {
      classEntry.types.set(typeId, { type_name: row.ticket_type!.name, price });
    }
  }

  return Array.from(byClass.entries()).map(([class_id, { class_name, types }]) => ({
    class_id,
    class_name,
    types: Array.from(types.entries()).map(([type_id, { type_name, price }]) => ({
      type_id,
      type_name,
      price,
    })),
  }));
}

/** POS tab values → DB `product_type` (aligned with `ProductService.getAllProducts`). */
function prismaProductTypesForPosTab(tab: string): product_type[] {
  const t = tab.trim().toUpperCase();
  if (t === 'PRODUCT') return [product_type.SINGLE];
  if (t === 'COURSE') return [product_type.COURSE, product_type.PRIVATE_SESSION];
  if (t === 'EVENT') return [product_type.EVENT];
  return [];
}

export class ScheduleService {
  /**
   * Distinct calendar dates (YYYY-MM-DD) that have at least one active schedule
   * for products of the given POS tab type, on or after today in each schedule's business-unit timezone.
   */
  async getAllSchedules(
    user: AuthenticatedRequest['user'],
    productTypeTab: string,
  ): Promise<string[]> {
    const buIds = user.data_scope.business_unit ?? [];
    if (!buIds.length) return [];

    const prismaTypes = prismaProductTypesForPosTab(productTypeTab);
    if (!prismaTypes.length) return [];

    const schedules = await prisma.schedule.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: buIds },
        product: {
          is_deleted: false,
          product_type: { in: prismaTypes },
        },
      },
      select: { start_datetime: true, business_unit_id: true },
    });

    const timezoneByBusinessUnit = new Map<number, string>();
    const uniqueOnOrAfterToday = new Set<string>();

    for (const row of schedules) {
      if (!row.start_datetime) {
        continue;
      }

      let timezone = timezoneByBusinessUnit.get(row.business_unit_id);
      if (!timezone) {
        timezone = await resolveBusinessUnitTimezone(row.business_unit_id);
        timezoneByBusinessUnit.set(row.business_unit_id, timezone);
      }

      const dayStr = formatScheduleDateYmd(row.start_datetime, timezone);
      if (!dayStr) {
        continue;
      }

      if (dayStr >= todayYmdInBusinessTimezone(timezone)) {
        uniqueOnOrAfterToday.add(dayStr);
      }
    }

    return Array.from(uniqueOnOrAfterToday).sort();
  }

  async getProductTimeSlots(
    product_id: number,
    class_id: number,
    type_id: number,
    date?: Date,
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

    const businessTimezone = await resolveBusinessUnitTimezone(existingProduct.business_unit_id);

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
              price_on_class: true,
              priceCardClasses: {
                where: { ticket_class_id: class_id },
                select: {
                  price: true,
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
        const price = c.price_card?.price_on_class
          ? priceCardClass?.price != null
            ? Number(priceCardClass.price)
            : null
          : priceCardTicketType?.price != null
            ? Number(priceCardTicketType.price)
            : null;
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
        session_dates:
          session.session_dates && Array.isArray(session.session_dates)
            ? (session.session_dates.map(
                d => new Date(d as string).toISOString().split('T')[0],
              ) as string[])
            : [],
        days_of_week: Array.isArray(session.days_of_week)
          ? session.days_of_week.map((d: any) => String(d).toUpperCase())
          : [],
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
              price_on_class: true,
              priceCardClasses: {
                where: {
                  ticket_class_id: class_id,
                },
                select: {
                  price: true,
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
          prerequisites: Array.isArray(courseProduct.prerequisites)
            ? courseProduct.prerequisites.map((d: any) => String(d))
            : [],
          format: courseProduct.format,
          learning_objectives: Array.isArray(courseProduct.learning_objectives)
            ? courseProduct.learning_objectives.map((d: any) => String(d))
            : [],
          materials_included: Array.isArray(courseProduct.materials_included)
            ? courseProduct.materials_included.map((d: any) => String(d))
            : [],
          materials_required: Array.isArray(courseProduct.materials_required)
            ? courseProduct.materials_required.map((d: any) => String(d))
            : [],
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
          days_of_week: Array.isArray(courseProduct.days_of_week)
            ? courseProduct.days_of_week.map((d: any) => String(d))
            : [],
          courseSession: formattedCourseSessions,
          coursePricing: coursePricing.map(cp => {
            const priceCardClass = cp.price_card?.priceCardClasses?.[0];
            const priceCardTicketType = priceCardClass?.priceCardTicketTypes?.[0];
            const price = cp.price_card?.price_on_class
              ? priceCardClass?.price != null
                ? Number(priceCardClass.price)
                : null
              : priceCardTicketType?.price != null
                ? Number(priceCardTicketType.price)
                : null;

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

    const hasDateFilter = !!date;
    const formatted = hasDateFilter
      ? formatScheduleDateYmd(date, businessTimezone) ??
        moment(date).format('YYYY-MM-DD')
      : null;
    const nowInstant = nowInBusinessTimezone(businessTimezone).toUTC().toJSDate();

    const schedules = hasDateFilter
      ? await prisma.$queryRaw<
          {
            schedule_id: number;
            schedule_date: Date | string;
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
      s.start_datetime AS schedule_date,
      spc.price_card_id,

      tsr.id AS time_slot_range_id,
      tsr.start_time,
      tsr.end_time,

      tc.id AS ticket_class_id,
      tc.name AS ticket_class_name,

      CASE
        WHEN pc.price_on_class = true THEN ${type_id}
        ELSE tt.id
      END AS ticket_type_id,
      CASE
        WHEN pc.price_on_class = true THEN COALESCE(tt_input.name, '')
        ELSE tt.name
      END AS ticket_type_name,

      CASE
        WHEN pc.price_on_class = true THEN pcc.price
        ELSE pctt.price
      END AS price
    FROM schedule s
    JOIN product p
      ON p.id = s.product_id
    JOIN schedule_price_card spc
      ON spc.schedule_id = s.id
      AND spc.is_active = true
      AND spc.is_deleted = false
    JOIN price_card pc
      ON pc.id = spc.price_card_id
    JOIN price_card_class pcc
      ON pcc.price_card_id = pc.id
    JOIN ticket_class tc
      ON tc.id = pcc.ticket_class_id
    LEFT JOIN price_card_ticket_types pctt
      ON pctt.price_card_class_id = pcc.id
      AND pctt.ticket_type_id = ${type_id}
    LEFT JOIN ticket_type tt
      ON tt.id = pctt.ticket_type_id
    LEFT JOIN ticket_type tt_input
      ON tt_input.id = ${type_id}
    JOIN product_time_slot pts
      ON pts.id = s.time_slots
    JOIN time_slot_range tsr
      ON tsr.id = pts.time_slot_range_id
    WHERE s.product_id = ${product_id}
      AND s.is_active = true
      AND TIMESTAMP(DATE(s.start_datetime), TIME(tsr.start_time)) > ${nowInstant}
      AND pcc.ticket_class_id = ${class_id}
      AND (
        (pc.price_on_class = true AND pcc.price IS NOT NULL)
        OR (pc.price_on_class = false AND pctt.id IS NOT NULL)
      )
      AND (
        p.product_type = 'COURSE'
        OR DATE(s.start_datetime) = ${formatted}
      )
    `
      : await prisma.$queryRaw<
          {
            schedule_id: number;
            schedule_date: Date | string;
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
      s.start_datetime AS schedule_date,
      spc.price_card_id,

      tsr.id AS time_slot_range_id,
      tsr.start_time,
      tsr.end_time,

      tc.id AS ticket_class_id,
      tc.name AS ticket_class_name,

      CASE
        WHEN pc.price_on_class = true THEN ${type_id}
        ELSE tt.id
      END AS ticket_type_id,
      CASE
        WHEN pc.price_on_class = true THEN COALESCE(tt_input.name, '')
        ELSE tt.name
      END AS ticket_type_name,

      CASE
        WHEN pc.price_on_class = true THEN pcc.price
        ELSE pctt.price
      END AS price
    FROM schedule s
    JOIN product p
      ON p.id = s.product_id
    JOIN schedule_price_card spc
      ON spc.schedule_id = s.id
      AND spc.is_active = true
      AND spc.is_deleted = false
    JOIN price_card pc
      ON pc.id = spc.price_card_id
    JOIN price_card_class pcc
      ON pcc.price_card_id = pc.id
    JOIN ticket_class tc
      ON tc.id = pcc.ticket_class_id
    LEFT JOIN price_card_ticket_types pctt
      ON pctt.price_card_class_id = pcc.id
      AND pctt.ticket_type_id = ${type_id}
    LEFT JOIN ticket_type tt
      ON tt.id = pctt.ticket_type_id
    LEFT JOIN ticket_type tt_input
      ON tt_input.id = ${type_id}
    JOIN product_time_slot pts
      ON pts.id = s.time_slots
    JOIN time_slot_range tsr
      ON tsr.id = pts.time_slot_range_id
    WHERE s.product_id = ${product_id}
      AND s.is_active = true
      AND TIMESTAMP(DATE(s.start_datetime), TIME(tsr.start_time)) > ${nowInstant}
      AND pcc.ticket_class_id = ${class_id}
      AND (
        (pc.price_on_class = true AND pcc.price IS NOT NULL)
        OR (pc.price_on_class = false AND pctt.id IS NOT NULL)
      )
    `;

    const activeSchedules = schedules.filter(schedule => {
      const scheduleDate =
        schedule.schedule_date ?? (hasDateFilter && formatted ? `${formatted}T00:00:00` : null);
      return isScheduleSlotAfterNow(scheduleDate, schedule.start_time, businessTimezone);
    });

    const seenSlotKeys = new Set<string>();
    const dedupedSchedules = activeSchedules.filter(schedule => {
      const scheduleDateYmd = schedule.schedule_date
        ? formatScheduleDateYmd(schedule.schedule_date, businessTimezone)
        : hasDateFilter
          ? formatted
          : '';
      const slotKey = [
        scheduleDateYmd ?? '',
        String(schedule.start_time),
        String(schedule.end_time),
        Number(schedule.ticket_class_id),
        Number(schedule.ticket_type_id),
      ].join('|');
      if (seenSlotKeys.has(slotKey)) {
        return false;
      }
      seenSlotKeys.add(slotKey);
      return true;
    });

    // Extract schedule IDs and fetch capacity records
    const scheduleIds = dedupedSchedules.map(s => Number(s.schedule_id));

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

    const productTimeSlots = dedupedSchedules.map(schedule => {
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
        date: schedule.schedule_date
          ? formatScheduleDateYmd(schedule.schedule_date, businessTimezone)
          : null,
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

    productTimeSlots.sort((a, b) => {
      const dateA = a.date ?? '';
      const dateB = b.date ?? '';
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return (a.start_time ?? '').localeCompare(b.start_time ?? '');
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
              price_on_class: true,
              priceCardClasses: {
                where: { ticket_class_id: class_id },
                select: {
                  price: true,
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
        const price = c.price_card?.price_on_class
          ? priceCardClass?.price != null
            ? Number(priceCardClass.price)
            : null
          : priceCardTicketType?.price != null
            ? Number(priceCardTicketType.price)
            : null;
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

  async getEventOccurrences(
    req: AuthenticatedRequest,
    user: AuthenticatedRequest['user'],
    product_id: number,
    /** Calendar day in YYYY-MM-DD (interpreted as UTC midnight bounds). */
    dateYmd: string,
  ): Promise<
    Array<{
      schedule_id: number;
      event_config_id: number | null;
      occurrence_name: string | null;
      is_seat_booking_enabled: boolean;
      date: string; // YYYY-MM-DD
      start_time: string; // HH:mm
      end_time: string; // HH:mm
      // price_card: { id: number | null; name: string | null };
      seat_layout?: {
        layout_id: number | null;
        chart_id: string | null;
      };
      prices: {
        class_id: number;
        class_name: string;
        types: {
          type_id: number;
          type_name: string;
          price: number;
        }[];
      }[];
    }>
  > {
    const product = await prisma.product.findFirst({
      where: { id: product_id, is_deleted: false },
      select: { id: true, product_type: true, business_unit_id: true },
    });

    if (!product) throw new Error('Product was not found');
    if (String(product.product_type) !== 'EVENT') throw new Error('Product is not an EVENT');
    if (!product.business_unit_id) throw new Error('Product business unit is not set');

    const { business_unit } = user.data_scope;
    if (!business_unit.includes(product.business_unit_id)) {
      throw new Error('Business unit was not found');
    }

    const saleChannel = req.posSession?.sale_channel_id ?? null;
    if (!saleChannel) throw new Error('Sale channel not found');

    const businessTimezone = await resolveBusinessUnitTimezone(product.business_unit_id);
    const nowInstant = new Date();

    const whereClause: any = {
      product_id,
      is_deleted: false,
      is_active: true,
      ...buildSchedulePosAccessWhere(saleChannel),
    };

    if (dateYmd) {
      const { start: dayStart, end: dayEnd } = utcBoundsForCalendarDayYmd(
        dateYmd,
        businessTimezone,
      );

      whereClause.start_datetime = {
        gte: dayStart > nowInstant ? dayStart : nowInstant,
        lte: dayEnd,
      };
    } else {
      whereClause.start_datetime = {
        gte: nowInstant,
      };
    }

    const schedules = await prisma.schedule.findMany({
      where: whereClause,
      select: {
        id: true,
        start_datetime: true,
        end_datetime: true,
        product_time_slot: {
          select: {
            time_slot_range: {
              select: {
                start_time: true,
                end_time: true,
              },
            },
          },
        },
        eventConfigs: {
          where: {
            is_deleted: false,
            is_active: true,
            layout_id: { not: null },
          },
          select: {
            id: true,
            name: true,
            schedule_id: true,
            is_seat_booking_enabled: true,
            layout: {
              select: {
                id: true,
                chart_id: true,
              },
            },
          },
        },
      },
      orderBy: [
        { start_datetime: 'asc' },
        { id: 'asc' },
      ],
    });

    const upcomingSchedules = schedules.filter(s => {
      if (!s.start_datetime) {
        return false;
      }
      if (s.start_datetime.getTime() > nowInstant.getTime()) {
        return true;
      }
      const slotStart = s.product_time_slot?.time_slot_range?.start_time;
      if (!slotStart) {
        return false;
      }
      return isScheduleSlotAfterNow(s.start_datetime, slotStart, businessTimezone);
    });

    const scheduleIds = upcomingSchedules.map(s => s.id);
    const { scheduleIdsUsingOverrides, allowedScheduleIds } = await resolveSchedulePosAccess(
      scheduleIds,
      saleChannel,
    );
    const accessibleSchedules = upcomingSchedules.filter(s => allowedScheduleIds.has(s.id));
    const pricingBySchedule = await loadEventPricingsByScheduleIdForPos(
      product_id,
      [...allowedScheduleIds],
      saleChannel,
      scheduleIdsUsingOverrides,
    );

    const data = accessibleSchedules.map(s => {
      const slotRange = s.product_time_slot?.time_slot_range;
      const ymd = formatScheduleWallDateYmd(s.start_datetime);
      const start = slotRange?.start_time
        ? formatScheduleWallTimeHm(slotRange.start_time)
        : formatScheduleWallTimeHm(s.start_datetime);
      const end = slotRange?.end_time
        ? formatScheduleWallTimeHm(slotRange.end_time)
        : formatScheduleWallTimeHm(s.end_datetime);
      const ec =
        s.eventConfigs?.find(c => Number(c.schedule_id) === Number(s.id)) ??
        s.eventConfigs?.[0] ??
        null;

      const prices = buildEventOccurrencePricesFromRows(pricingBySchedule.get(s.id) ?? []);

      return {
        schedule_id: s.id,
        event_config_id: ec?.id ?? null,
        occurrence_name: ec?.name ?? null,
        is_seat_booking_enabled: Boolean(ec?.is_seat_booking_enabled),
        date: ymd ?? '',
        start_time: start ?? '',
        end_time: end ?? '',
        // price_card: {
        //   id: s.price_card?.id ?? null,
        //   name: s.price_card?.name ?? null,
        // },
        seat_layout: {
          layout_id: ec?.layout?.id ?? null,
          chart_id: ec?.layout?.chart_id ?? null,
        },
        prices,
      };
    });

    return data.filter(r => Boolean(r.start_time && r.end_time));

    // return schedules
    //   .map(s => {
    //     const ymd = s.start_datetime ? s.start_datetime.toISOString().slice(0, 10) : null;
    //     const start = moment(s.start_datetime).format('HH:mm');
    //     const end = moment(s.end_datetime).format('HH:mm');
    //     const ec =
    //       s.eventConfigs?.find(c => Number(c.schedule_id) === Number(s.id)) ??
    //       s.eventConfigs?.[0] ??
    //       null;

    //     const prices =
    //       s.price_card?.priceCardClasses?.map(pc => {
    //         return {
    //           class_id: pc.ticket_class.id,
    //           class_name: pc.ticket_class.name,
    //           types: pc.priceCardTicketTypes.map(pt => {
    //             return {
    //               type_id: pt.ticket_type?.id ?? 0,
    //               type_name: pt.ticket_type?.name ?? '',
    //               price: Number(pt.price),
    //             };
    //           }),
    //         };
    //       }) ?? [];

    //     return {
    //       schedule_id: s.id,
    //       event_config_id: ec?.id ?? null,
    //       occurrence_name: ec?.name ?? null,
    //       is_seat_booking_enabled: Boolean(ec?.is_seat_booking_enabled),
    //       date: ymd ?? '',
    //       start_time: start ?? '',
    //       end_time: end ?? '',
    //       price_card: {
    //         id: s.price_card?.id ?? null,
    //         name: s.price_card?.name ?? null,
    //       },
    //       seat_layout: {
    //         layout_id: ec?.layout?.id ?? null,
    //         chart_id: ec?.layout?.chart_id ?? null,
    //       },
    //       prices: prices ?? [],
    //     };
    //   })
    //   .filter(r => r.start_time && r.end_time);
  }

  async getSeatPricesForPriceCard(
    user: AuthenticatedRequest['user'],
    price_card_id: number,
    ticket_type_id: number | null,
    ticket_class_ids: number[],
  ): Promise<Record<string, number>> {
    // Security: ensure user has access to the business unit owning this price card
    const priceCard = await prisma.price_card.findFirst({
      where: { id: price_card_id, is_deleted: false },
      select: { id: true, business_unit_id: true },
    });
    if (!priceCard) throw new Error('Price card not found');
    if (!priceCard.business_unit_id) throw new Error('Price card business unit not set');

    const { business_unit } = user.data_scope;
    if (!business_unit.includes(priceCard.business_unit_id)) {
      throw new Error('Business unit was not found');
    }

    const where: any = { price_card_id };
    // If provided, try to narrow; otherwise return full map for the price card.
    if (Array.isArray(ticket_class_ids) && ticket_class_ids.length > 0) {
      where.OR = [
        { ticket_class_id: { in: ticket_class_ids } },
        { id: { in: ticket_class_ids } }, // some layouts store price_card_class.id as seat category
      ];
    }

    let rows = await prisma.price_card_class.findMany({
      where,
      select: {
        id: true,
        ticket_class_id: true,
        ticket_class: { select: { name: true } },
        priceCardTicketTypes: {
          select: { price: true, ticket_type_id: true },
        },
      },
    });

    // If no match, fall back to returning the full price card map.
    if (Array.isArray(ticket_class_ids) && ticket_class_ids.length > 0 && rows.length === 0) {
      rows = await prisma.price_card_class.findMany({
        where: { price_card_id },
        select: {
          id: true,
          ticket_class_id: true,
          ticket_class: { select: { name: true } },
          priceCardTicketTypes: {
            select: { price: true, ticket_type_id: true },
          },
        },
      });
    }

    const out: Record<string, number> = {};
    for (const r of rows) {
      const all = Array.isArray(r.priceCardTicketTypes) ? r.priceCardTicketTypes : [];

      const preferred =
        ticket_type_id != null
          ? all.find(x => Number(x.ticket_type_id) === Number(ticket_type_id))
          : null;

      const prices = all.map(x => Number(x.price)).filter(n => Number.isFinite(n));

      const picked = preferred
        ? Number(preferred.price)
        : prices.length
          ? Math.min(...prices)
          : NaN;
      if (!Number.isFinite(picked)) continue;

      // Return both keys so the client can lookup by either seat.category representation.
      out[String(r.ticket_class_id)] = picked;
      out[String(r.id)] = picked;
      if (r.ticket_class?.name) {
        out[String(r.ticket_class.name).trim().toLowerCase()] = picked;
      }
    }
    return out;
  }

  async getSeatPriceRowsForPriceCard(
    user: AuthenticatedRequest['user'],
    price_card_id: number,
    ticket_class_ids: number[],
  ): Promise<
    Array<{
      price: number;
      seat_class: { id: number; name: string | null };
      seat_type: { id: number; name: string | null };
    }>
  > {
    console.log('price_card_id====>', price_card_id);
    console.log('ticket_class_ids====>', ticket_class_ids);
    // Use same auth + selection rules as map method, but return structured rows.
    const priceCard = await prisma.price_card.findFirst({
      where: { id: price_card_id, is_deleted: false },
      select: { id: true, business_unit_id: true },
    });
    if (!priceCard) throw new Error('Price card not found');
    if (!priceCard.business_unit_id) throw new Error('Price card business unit not set');

    const { business_unit } = user.data_scope;
    if (!business_unit.includes(priceCard.business_unit_id)) {
      throw new Error('Business unit was not found');
    }

    const where: any = { price_card_id };
    if (Array.isArray(ticket_class_ids) && ticket_class_ids.length > 0) {
      where.OR = [{ ticket_class_id: { in: ticket_class_ids } }];
    }

    console.log('where====>', JSON.stringify(where, null, 2));

    let rows = await prisma.price_card_class.findMany({
      where,
      select: {
        id: true,
        ticket_class_id: true,
        ticket_class: { select: { id: true, name: true } },
        priceCardTicketTypes: {
          select: {
            price: true,
            ticket_type: { select: { id: true, name: true } },
            ticket_type_id: true,
          },
        },
      },
    });

    console.log('rows====>1', rows);

    if (Array.isArray(ticket_class_ids) && ticket_class_ids.length > 0 && rows.length === 0) {
      rows = await prisma.price_card_class.findMany({
        where: { price_card_id },
        select: {
          id: true,
          ticket_class_id: true,
          ticket_class: { select: { id: true, name: true } },
          priceCardTicketTypes: {
            select: {
              price: true,
              ticket_type: { select: { id: true, name: true } },
              ticket_type_id: true,
            },
          },
        },
      });
    }

    console.log('rows====>2', rows);

    const out: Array<{
      price: number;
      seat_class: { id: number; name: string | null };
      seat_type: { id: number; name: string | null };
    }> = [];

    for (const r of rows) {
      const all = Array.isArray(r.priceCardTicketTypes) ? r.priceCardTicketTypes : [];
      // Always return the FIRST ticket type (deterministic) and use that price.
      // We intentionally ignore ticket_type_id here per POS contract.
      const picked =
        all
          .slice()
          .sort((a, b) => Number(a.ticket_type_id) - Number(b.ticket_type_id))
          .find(x => Number.isFinite(Number(x.price))) ?? null;
      if (!picked) continue;

      const price = Number(picked.price);
      if (!Number.isFinite(price)) continue;

      out.push({
        price,
        seat_class: {
          id: Number(r.ticket_class?.id ?? r.ticket_class_id),
          name: r.ticket_class?.name ?? null,
        },
        seat_type: {
          id: Number(picked.ticket_type?.id ?? picked.ticket_type_id),
          name: picked.ticket_type?.name ?? null,
        },
      });
    }

    return out;
  }

  async getScheduleTicketVariants(
    user: AuthenticatedRequest['user'],
    schedule_id: number,
  ): Promise<ScheduleTicketVariant[]> {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: schedule_id,
        is_active: true,
        is_deleted: false,
      },
      select: {
        schedulePriceCards: {
          where: {
            is_active: true,
            is_deleted: false,
          },
          orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
          take: 1,
          select: {
            price_card: {
              select: {
                id: true,
                business_unit_id: true,
                price_on_class: true,
                priceCardClasses: {
                  select: {
                    price: true,
                    ticket_class: {
                      select: { id: true, name: true },
                    },
                    priceCardTicketTypes: {
                      select: {
                        price: true,
                        ticket_type: {
                          select: { id: true, name: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!schedule) {
      throw new Error('Schedule not found');
    }

    const priceCard = schedule.schedulePriceCards?.[0]?.price_card;
    if (!priceCard) {
      throw new Error('Price card not found for schedule');
    }

    if (!priceCard.business_unit_id) {
      throw new Error('Price card business unit not set');
    }

    const { business_unit } = user.data_scope;
    if (!business_unit.includes(priceCard.business_unit_id)) {
      throw new Error('Business unit was not found');
    }

    const usesClassPricing = Boolean(priceCard.price_on_class);
    const tickets: ScheduleTicketVariant[] = [];

    for (const pc of priceCard.priceCardClasses) {
      const ticketClass = pc.ticket_class;
      if (!ticketClass?.id) continue;

      if (usesClassPricing) {
        if (pc.price == null) continue;
        const firstType = pc.priceCardTicketTypes[0]?.ticket_type;
        tickets.push({
          ticket_class: {
            id: ticketClass.id,
            name: ticketClass.name,
            sort_order: 0,
          },
          ticket_type: {
            id: firstType?.id ?? 0,
            name: firstType?.name ?? '',
          },
          price: String(pc.price),
        });
        continue;
      }

      if (!pc.priceCardTicketTypes?.length) continue;
      for (const tt of pc.priceCardTicketTypes) {
        if (tt.price == null) continue;
        tickets.push({
          ticket_class: {
            id: ticketClass.id,
            name: ticketClass.name,
            sort_order: 0,
          },
          ticket_type: {
            id: tt.ticket_type?.id ?? 0,
            name: tt.ticket_type?.name ?? '',
          },
          price: String(tt.price),
        });
      }
    }

    return tickets;
  }

  async getPriceCardClasses(
    user: AuthenticatedRequest['user'],
    price_card_id: number,
  ): Promise<Array<{ id: number; name: string }>> {
    const priceCard = await prisma.price_card.findFirst({
      where: { id: price_card_id, is_deleted: false },
      select: { id: true, business_unit_id: true },
    });
    if (!priceCard) throw new Error('Price card not found');
    if (!priceCard.business_unit_id) throw new Error('Price card business unit not set');

    const { business_unit } = user.data_scope;
    if (!business_unit.includes(priceCard.business_unit_id)) {
      throw new Error('Business unit was not found');
    }

    const rows = await prisma.price_card_class.findMany({
      where: {
        price_card_id,
      },
      select: {
        ticket_class: { select: { id: true, name: true } },
      },
      orderBy: { id: 'asc' },
    });

    return rows
      .map(r => r.ticket_class)
      .filter((x): x is { id: number; name: string } => !!x && !!x.id);
  }
}
