import { prisma } from '@/config/prisma';
import { schedule_type, schedule_Status, product_type } from '@prisma/client';
import crypto from 'crypto';
import {
  CreateSchedulePayload,
  MoveBlockPayload,
  CopyTemplateToDatePayload,
} from './roaster.types';

function parseDdMmYyyyToDateRange(dateStr: string): { startOfDay: Date; endOfDay: Date } {
  const parts = dateStr.trim().split('-');
  if (
    parts.length !== 3 ||
    parts[0] === undefined ||
    parts[1] === undefined ||
    parts[2] === undefined
  ) {
    throw new Error('Date must be in dd-mm-yyyy format');
  }
  const day = Number.parseInt(parts[0], 10);
  const month = Number.parseInt(parts[1], 10) - 1;
  const year = Number.parseInt(parts[2], 10);
  if (isNaN(day) || isNaN(month) || isNaN(year)) {
    throw new Error('Date must be in dd-mm-yyyy format');
  }
  const startOfDay = new Date(year, month, day, 0, 0, 0, 0);
  const endOfDay = new Date(year, month, day, 23, 59, 59, 999);
  return { startOfDay, endOfDay };
}

function parseDdMmYyyy(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.trim().split('-');
  if (
    parts.length !== 3 ||
    parts[0] === undefined ||
    parts[1] === undefined ||
    parts[2] === undefined
  ) {
    throw new Error('Date must be in dd-mm-yyyy format');
  }
  const day = Number.parseInt(parts[0], 10);
  const month = Number.parseInt(parts[1], 10) - 1;
  const year = Number.parseInt(parts[2], 10);
  if (isNaN(day) || isNaN(month) || isNaN(year)) {
    throw new Error('Date must be in dd-mm-yyyy format');
  }
  return { year, month, day };
}

function parseTimeToMinutes(timeStr: string): { hours: number; minutes: number; seconds: number } {
  const parts = timeStr.trim().split(':');
  const hours = Number.parseInt(parts[0] ?? '0', 10);
  const minutes = Number.parseInt(parts[1] ?? '0', 10);
  const seconds = parts[2] !== undefined ? Number.parseInt(parts[2], 10) : 0;
  if (isNaN(hours) || isNaN(minutes) || isNaN(seconds)) {
    throw new Error('Invalid time format. Use HH:mm or HH:mm:ss');
  }
  return { hours, minutes, seconds };
}

function toScheduleDateTime(year: number, month: number, day: number, timeStr: string): Date {
  const { hours, minutes, seconds } = parseTimeToMinutes(timeStr);
  return new Date(year, month, day, hours, minutes, seconds, 0);
}

export class RoasterService {
  async getSchedulesByBusinessUnitAndDate(
    businessUnitId: number,
    dateStr: string,
    instructorIds?: number[],
    courseIds?: number[],
  ) {
    const { startOfDay, endOfDay } = parseDdMmYyyyToDateRange(dateStr);
    console.log('startOfDay===>', instructorIds, courseIds);
    // console.log("endOfDay", endOfDay);
    const schedules = await prisma.course_schedule.findMany({
      where: {
        business_unit_id: businessUnitId,
        is_deleted: false,
        date: { gte: startOfDay, lte: endOfDay },
        ...(instructorIds && instructorIds.length > 0 && { instructor_id: { in: instructorIds } }),
        ...(courseIds &&
          courseIds.length > 0 && {
            OR: [
              {
                schedule_type: { notIn: [schedule_type.COURSE, schedule_type.PRIVATE_SESSION] },
              },
              {
                course_id: { in: courseIds },
              },
            ],
          }),
      },
      select: {
        id: true,
        date: true,
        start_time: true,
        end_time: true,
        schedule_type: true,
        instructor: {
          select: { id: true, first_name: true, last_name: true },
        },
        course: {
          select: { id: true, name: true },
        },
        instructor_role: {
          select: { id: true, name: true },
        },
        customer_name: true,
        customer_email: true,
        customer_phone: true,
        is_paid: true,
        schedule_Status: true,
        attribute: {
          select: { id: true, value: true },
        },
      },
    });
    return schedules;
  }

  async deleteSchedule(scheduleId: number): Promise<{ id: number }> {
    const schedule = await prisma.course_schedule.findFirst({
      where: { id: scheduleId, is_deleted: false },
      select: { id: true, schedule_type: true },
    });
    if (!schedule) {
      throw new Error('Schedule was not found');
    }
    if (
      schedule.schedule_type !== schedule_type.ROLE &&
      schedule.schedule_type !== schedule_type.BREAK
    ) {
      throw new Error('Only BREAK and ROLE schedules can be deleted');
    }
    await prisma.course_schedule.update({
      where: { id: scheduleId },
      data: { is_deleted: true, updated_at: new Date() },
    });
    return { id: scheduleId };
  }

  async createSchedule(payload: CreateSchedulePayload) {
    const {
      business_unit_id,
      date: dateStr,
      schedule_type: scheduleType,
      slots,
      instructor_role_id,
      course_id,
      customer_name,
      customer_email,
      customer_phone,
      customer_country_code,
      is_paid,
    } = payload;

    const { year, month, day } = parseDdMmYyyy(dateStr);
    const dateOnly = new Date(year, month, day, 0, 0, 0, 0);

    const businessUnit = await prisma.business_unit.findFirst({
      where: { id: business_unit_id, is_deleted: false },
      select: { id: true },
    });
    if (!businessUnit) {
      throw new Error('Business unit was not found');
    }

    const instructorIds = [...new Set(slots.map(s => s.instructor_id))];
    const instructors = await prisma.users.findMany({
      where: {
        id: { in: instructorIds },
        business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });
    const foundIds = new Set(instructors.map(i => i.id));
    const missing = instructorIds.filter(id => !foundIds.has(id));
    if (missing.length > 0) {
      throw new Error('One or more instructors were not found or are not active');
    }

    if (scheduleType === 'ROLE') {
      if (instructor_role_id == null || instructor_role_id === undefined) {
        throw new Error('Instructor role ID is required for ROLE schedules');
      }
      const role = await prisma.business_unit_instructor_roles.findFirst({
        where: {
          id: instructor_role_id,
          business_unit_id,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });
      if (!role) {
        throw new Error('Instructor role was not found or is not active');
      }
    }

    if (scheduleType === 'PRIVATE_SESSION') {
      if (!customer_name?.trim()) {
        throw new Error('Customer name is required for PRIVATE_SESSION schedules');
      }
      if (course_id != null) {
        const course = await prisma.product.findFirst({
          where: {
            id: course_id,
            business_unit_id,
            product_type: product_type.COURSE,
            is_deleted: false,
          },
          select: { id: true },
        });
        if (!course) {
          throw new Error('Course was not found for the selected business unit');
        }
      }
    }

    const scheduleTypeEnum =
      scheduleType === 'ROLE'
        ? schedule_type.ROLE
        : scheduleType === 'PRIVATE_SESSION'
          ? schedule_type.PRIVATE_SESSION
          : schedule_type.BREAK;

    const groupKey = crypto.randomUUID();
    const status =
      scheduleType === 'PRIVATE_SESSION' ? schedule_Status.BOOKED : schedule_Status.SCHEDULED;

    const rows = slots.map(slot => {
      const startDateTime = toScheduleDateTime(year, month, day, slot.start_time);
      const endDateTime = toScheduleDateTime(year, month, day, slot.end_time);
      const row: any = {
        business_unit_id,
        instructor_id: slot.instructor_id,
        date: dateOnly,
        start_time: startDateTime,
        end_time: endDateTime,
        schedule_type: scheduleTypeEnum,
        schedule_Status: status,
        is_deleted: false,
        group_identifier_key: `roaster-v1-${scheduleType}-${groupKey}`,
      };
      if (scheduleType === 'ROLE' && instructor_role_id != null) {
        row.instructor_role_id = instructor_role_id;
        row.course_id = null;
        row.customer_name = null;
        row.customer_email = null;
        row.customer_phone = null;
        row.customer_country_code = null;
        row.is_paid = false;
      } else if (scheduleType === 'PRIVATE_SESSION') {
        row.instructor_role_id = null;
        row.course_id = course_id ?? null;
        row.customer_name = customer_name ?? null;
        row.customer_email = customer_email ?? null;
        row.customer_phone = customer_phone ?? null;
        row.customer_country_code = customer_country_code ?? null;
        row.is_paid = is_paid ?? false;
      } else {
        row.instructor_role_id = null;
        row.course_id = null;
        row.customer_name = null;
        row.customer_email = null;
        row.customer_phone = null;
        row.customer_country_code = null;
        row.is_paid = false;
      }
      return row;
    });

    const result = await prisma.course_schedule.createMany({ data: rows });
    return { created: result.count };
  }

  async moveBlock(payload: MoveBlockPayload): Promise<{ id: number }> {
    const { old_block_id, new_start_time, new_instructor_id, interval } = payload;

    const block = await prisma.course_schedule.findFirst({
      where: { id: old_block_id, is_deleted: false },
      select: { id: true, date: true, business_unit_id: true },
    });
    if (!block) {
      throw new Error('Block was not found');
    }

    const d = block.date;
    const year = d.getFullYear();
    const month = d.getMonth();
    const day = d.getDate();
    const { hours, minutes } = parseTimeToMinutes(new_start_time);
    const newStartDateTime = new Date(year, month, day, hours, minutes, 0, 0);
    const newEndDateTime = new Date(newStartDateTime.getTime() + interval * 60 * 1000);

    const instructor = await prisma.users.findFirst({
      where: {
        id: new_instructor_id,
        business_unit_id: block.business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });
    if (!instructor) {
      throw new Error('Instructor was not found or is not active for this business unit');
    }

    // const dateStart = new Date(year, month, day, 0, 0, 0, 0);
    // const dateEnd = new Date(year, month, day, 23, 59, 59, 999);

    // const overlapping = await prisma.course_schedule.findMany({
    //   where: {
    //     business_unit_id: block.business_unit_id,
    //     date: { gte: dateStart, lte: dateEnd },
    //     instructor_id: new_instructor_id,
    //     is_deleted: false,
    //     id: { not: old_block_id },
    //     start_time: { lt: newEndDateTime },
    //     end_time: { gt: newStartDateTime },
    //   },
    //   select: { id: true },
    // });

    // if (overlapping.length > 0) {
    //   throw new Error('Overlap detected with an existing block for this instructor');
    // }

    await prisma.course_schedule.update({
      where: { id: old_block_id },
      data: {
        instructor_id: new_instructor_id,
        start_time: newStartDateTime,
        end_time: newEndDateTime,
        updated_at: new Date(),
      },
    });

    return { id: old_block_id };
  }

  async copyTemplateToDate(
    payload: CopyTemplateToDatePayload,
  ): Promise<{ created: number; skipped: number }> {
    const { business_unit_id, date: dateStr } = payload;
    const { year, month, day } = parseDdMmYyyy(dateStr);
    const targetDateStart = new Date(year, month, day, 0, 0, 0, 0);
    const targetDateEnd = new Date(year, month, day, 23, 59, 59, 999);

    const businessUnit = await prisma.business_unit.findFirst({
      where: { id: business_unit_id, is_deleted: false },
      select: { id: true },
    });
    if (!businessUnit) {
      throw new Error('Business unit was not found');
    }

    const templateMonth = month + 1;
    const templates = await prisma.schedule_template.findMany({
      where: {
        business_unit_id,
        month: templateMonth,
        year,
        is_deleted: false,
        schedule_type: { in: [schedule_type.BREAK, schedule_type.ROLE] },
      },
      select: {
        id: true,
        instructor_id: true,
        start_time: true,
        end_time: true,
        schedule_type: true,
        instructor_role_id: true,
        used_dates: true,
      },
    });

    const alreadyUsed = templates.some(
      t => Array.isArray(t.used_dates) && t.used_dates.includes(day as unknown as string),
    );
    if (alreadyUsed) {
      return { created: 0, skipped: templates.length };
    }

    let created = 0;
    let skipped = 0;
    const groupKey = crypto.randomUUID();

    for (const src of templates) {
      if (src.start_time == null || src.end_time == null) {
        skipped += 1;
        continue;
      }
      const srcStart = src.start_time instanceof Date ? src.start_time : new Date(src.start_time);
      const srcEnd = src.end_time instanceof Date ? src.end_time : new Date(src.end_time);
      const newStart = new Date(
        year,
        month,
        day,
        srcStart.getHours(),
        srcStart.getMinutes(),
        srcStart.getSeconds(),
        srcStart.getMilliseconds(),
      );
      const newEnd = new Date(
        year,
        month,
        day,
        srcEnd.getHours(),
        srcEnd.getMinutes(),
        srcEnd.getSeconds(),
        srcEnd.getMilliseconds(),
      );

      const instructorId = src.instructor_id;
      if (instructorId == null) {
        skipped += 1;
        continue;
      }

      const overlapping = await prisma.course_schedule.findMany({
        where: {
          business_unit_id,
          date: { gte: targetDateStart, lte: targetDateEnd },
          instructor_id: instructorId,
          is_deleted: false,
          start_time: { lt: newEnd },
          end_time: { gt: newStart },
        },
        select: { id: true },
      });

      if (overlapping.length > 0) {
        skipped += 1;
        continue;
      }

      await prisma.course_schedule.create({
        data: {
          business_unit_id,
          instructor_id: instructorId,
          time_slot_id: null,
          attribute_id: null,
          date: targetDateStart,
          start_time: newStart,
          end_time: newEnd,
          schedule_type: src.schedule_type,
          instructor_role_id:
            src.schedule_type === schedule_type.ROLE ? src.instructor_role_id : null,
          course_id: null,
          customer_name: null,
          customer_email: null,
          customer_phone: null,
          is_paid: false,
          schedule_Status: schedule_Status.SCHEDULED,
          group_identifier_key: `roaster-v1-copy-${groupKey}`,
          is_active: true,
          is_deleted: false,
        },
      });
      const existingUsed = src.used_dates ?? [];
      if (Array.isArray(existingUsed) && !existingUsed.includes(day as unknown as string)) {
        await prisma.schedule_template.update({
          where: { id: src.id },
          data: { used_dates: [...existingUsed, day] },
        });
      }
      created += 1;
    }

    return { created, skipped };
  }
}
