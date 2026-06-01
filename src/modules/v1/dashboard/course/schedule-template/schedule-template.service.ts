import { prisma } from '@/config/prisma';
import { schedule_type } from '@prisma/client';
import {
  CreateScheduleTemplatePayload,
  MoveTemplateBlockPayload,
  CopyScheduleTemplatePayload,
} from './schedule-template.types';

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

function toTemplateDateTime(year: number, month: number, timeStr: string): Date {
  const { hours, minutes, seconds } = parseTimeToMinutes(timeStr);
  return new Date(year, month - 1, 1, hours, minutes, seconds, 0);
}

function dayKey(d: Date): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

function isNextDay(a: Date, b: Date): boolean {
  const dayMs = 24 * 60 * 60 * 1000;
  return dayKey(b) - dayKey(a) === dayMs;
}

function collapseConsecutiveDates(dates: Date[]): { start_date: Date; end_date: Date }[] {
  if (dates.length === 0) return [];
  const sorted = [...dates].sort((a, b) => dayKey(a) - dayKey(b));
  const ranges: { start_date: Date; end_date: Date }[] = [];
  const first = sorted[0]!;
  let start = new Date(first);
  start.setHours(0, 0, 0, 0);
  let end = new Date(first);
  end.setHours(23, 59, 59, 999);
  for (let i = 1; i < sorted.length; i++) {
    const d = sorted[i]!;
    const dStart = new Date(d);
    dStart.setHours(0, 0, 0, 0);
    if (isNextDay(end, dStart)) {
      end = new Date(d);
      end.setHours(23, 59, 59, 999);
    } else {
      ranges.push({ start_date: start, end_date: end });
      start = new Date(d);
      start.setHours(0, 0, 0, 0);
      end = new Date(d);
      end.setHours(23, 59, 59, 999);
    }
  }
  ranges.push({ start_date: start, end_date: end });
  return ranges;
}

export class ScheduleTemplateService {
  async createScheduleTemplate(
    payload: CreateScheduleTemplatePayload,
  ): Promise<{ created: number }> {
    const { business_unit_id, month, year, slots } = payload;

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

    const roleIds = [
      ...new Set(
        slots
          .filter(s => s.schedule_type === 'ROLE')
          .map(s => s.instructor_role_id!)
          .filter(Boolean),
      ),
    ];
    for (const roleId of roleIds) {
      const role = await prisma.business_unit_instructor_roles.findFirst({
        where: {
          id: roleId,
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

    const rows = slots.map(slot => {
      const startDateTime = toTemplateDateTime(year, month, slot.start_time);
      const endDateTime = toTemplateDateTime(year, month, slot.end_time);
      const row: {
        business_unit_id: number;
        instructor_id: number;
        instructor_role_id: number | null;
        month: number;
        year: number;
        start_time: Date;
        end_time: Date;
        schedule_type: typeof schedule_type.ROLE | typeof schedule_type.BREAK;
        is_active: boolean;
        is_deleted: boolean;
        used_dates: string[];
      } = {
        business_unit_id,
        instructor_id: slot.instructor_id,
        instructor_role_id:
          slot.schedule_type === 'ROLE' ? (slot.instructor_role_id ?? null) : null,
        month,
        year,
        start_time: startDateTime,
        end_time: endDateTime,
        schedule_type: slot.schedule_type === 'ROLE' ? schedule_type.ROLE : schedule_type.BREAK,
        is_active: true,
        is_deleted: false,
        used_dates: [],
      };
      return row;
    });

    const result = await prisma.schedule_template.createMany({ data: rows });
    return { created: result.count };
  }

  async getByBusinessUnitMonthYear(
    businessUnitId: number,
    month: number,
    year: number,
    instructorIds?: number[],
    courseIds?: number[],
  ) {
    const businessUnit = await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false },
      select: { id: true },
    });
    if (!businessUnit) {
      throw new Error('Business unit was not found');
    }

    let templates = [];
    templates = await prisma.schedule_template.findMany({
      where: {
        business_unit_id: businessUnitId,
        schedule_type: { in: [schedule_type.ROLE, schedule_type.BREAK] },
        month,
        year,
        is_deleted: false,
        ...(instructorIds && instructorIds.length > 0 && { instructor_id: { in: instructorIds } }),
      },
      select: {
        id: true,
        month: true,
        year: true,
        start_time: true,
        end_time: true,
        schedule_type: true,
        instructor: {
          select: { id: true, first_name: true, last_name: true },
        },
        instructor_role: {
          select: { id: true, name: true },
        },
      },
    });

    if (templates.length === 0) {
      const latestPreviousTemplate = await prisma.schedule_template.findFirst({
        where: {
          business_unit_id: businessUnitId,
          is_deleted: false,
          schedule_type: { in: [schedule_type.ROLE, schedule_type.BREAK] },
          OR: [{ year: { lt: year } }, { year: year, month: { lt: month } }],
        },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        select: { month: true, year: true },
      });

      if (latestPreviousTemplate) {
        templates = await prisma.schedule_template.findMany({
          where: {
            business_unit_id: businessUnitId,
            schedule_type: { in: [schedule_type.ROLE, schedule_type.BREAK] },
            month: latestPreviousTemplate.month,
            year: latestPreviousTemplate.year,
            is_deleted: false,
          },
          select: {
            id: true,
            month: true,
            year: true,
            start_time: true,
            end_time: true,
            schedule_type: true,
            instructor: {
              select: { id: true, first_name: true, last_name: true },
            },
            instructor_role: {
              select: { id: true, name: true },
            },
          },
        });
      }
    }

    const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);
    const courseSchedulesRaw = await prisma.course_schedule.findMany({
      where: {
        business_unit_id: businessUnitId,
        date: { gte: startOfMonth, lte: endOfMonth },
        schedule_type: { in: [schedule_type.COURSE, schedule_type.PRIVATE_SESSION] },
        is_deleted: false,
        ...(instructorIds && instructorIds.length > 0 && { instructor_id: { in: instructorIds } }),
        ...(courseIds && courseIds.length > 0 && { course_id: { in: courseIds } }),
      },
      select: {
        id: true,
        date: true,
        start_time: true,
        end_time: true,
        schedule_type: true,
        course_id: true,
        instructor_id: true,
        group_identifier_key: true,
        instructor: {
          select: { id: true, first_name: true, last_name: true },
        },
        course: {
          select: { id: true, name: true },
        },
        customer_name: true,
        customer_email: true,
        schedule_Status: true,
      },
    });

    // const groupKey = (row: (typeof courseSchedulesRaw)[0]) =>
    //   row.instructor_id != null && row.group_identifier_key != null
    //     ? `${row.instructor_id}:${row.group_identifier_key}`
    //     : `single:${row.id}`;

    // const grouped = new Map<
    //   string,
    //   {
    //     instructor_id: number | null;
    //     instructor: { id: number; first_name: string | null; last_name: string | null } | null;
    //     start_time: Date | null;
    //     end_time: Date | null;
    //     schedule_type: string;
    //     course_id: number | null;
    //     course: { id: number; name: string } | null;
    //     customer_name: string | null;
    //     customer_email: string | null;
    //     schedule_Status: string;
    //     dates: Date[];
    //   }
    // >();

    // for (const row of courseSchedulesRaw) {
    //   const key = groupKey(row);
    //   const date = row.date instanceof Date ? row.date : new Date(row.date);
    //   if (!grouped.has(key)) {
    //     grouped.set(key, {
    //       instructor_id: row.instructor_id,
    //       instructor: row.instructor,
    //       start_time: row.start_time,
    //       end_time: row.end_time,
    //       schedule_type: row.schedule_type,
    //       course_id: row.course_id,
    //       course: row.course,
    //       customer_name: row.customer_name,
    //       customer_email: row.customer_email,
    //       schedule_Status: row.schedule_Status,
    //       dates: [date],
    //     });
    //   } else {
    //     grouped.get(key)!.dates.push(date);
    //   }
    // }

    // const courseSchedules = Array.from(grouped.values()).map(g => ({
    //   instructor_id: g.instructor_id,
    //   instructor: g.instructor,
    //   start_time: g.start_time,
    //   end_time: g.end_time,
    //   schedule_type: g.schedule_type,
    //   course_id: g.course_id,
    //   course: g.course,
    //   customer_name: g.customer_name,
    //   customer_email: g.customer_email,
    //   schedule_Status: g.schedule_Status,
    //   date_ranges: collapseConsecutiveDates(g.dates),
    // }));

    // Helper to normalize time (CLOCK time only — ignores date part)
    const formatTimeOnly = (date: Date | null) =>
      date ? new Date(date).toISOString().slice(11, 19) : 'null';

    // Group by instructor + course + start_time + end_time
    const grouped = new Map<
      string,
      {
        instructor_id: number | null;
        instructor: { id: number; first_name: string | null; last_name: string | null } | null;
        start_time: Date | null;
        end_time: Date | null;
        schedule_type: string;
        course_id: number | null;
        course: { id: number; name: string } | null;
        customer_name: string | null;
        customer_email: string | null;
        schedule_Status: string;
        dates: Date[];
      }
    >();

    for (const row of courseSchedulesRaw) {
      const key = `${row.instructor_id ?? 'null'}:${
        row.course_id ?? 'null'
      }:${formatTimeOnly(row.start_time)}:${formatTimeOnly(row.end_time)}`;

      const date = row.date instanceof Date ? row.date : new Date(row.date);

      if (!grouped.has(key)) {
        grouped.set(key, {
          instructor_id: row.instructor_id,
          instructor: row.instructor,
          start_time: row.start_time,
          end_time: row.end_time,
          schedule_type: row.schedule_type,
          course_id: row.course_id,
          course: row.course,
          customer_name: row.customer_name,
          customer_email: row.customer_email,
          schedule_Status: row.schedule_Status,
          dates: [date],
        });
      } else {
        grouped.get(key)!.dates.push(date);
      }
    }

    const courseSchedules = Array.from(grouped.values()).map(g => ({
      instructor_id: g.instructor_id,
      instructor: g.instructor,
      start_time: g.start_time,
      end_time: g.end_time,
      schedule_type: g.schedule_type,
      course_id: g.course_id,
      course: g.course,
      customer_name: g.customer_name,
      customer_email: g.customer_email,
      schedule_Status: g.schedule_Status,
      date_ranges: collapseConsecutiveDates(g.dates.sort((a, b) => a.getTime() - b.getTime())),
    }));

    return { templates, courseSchedules };
  }

  async moveBlock(payload: MoveTemplateBlockPayload): Promise<{ id: number }> {
    const { old_block_id, new_start_time, new_instructor_id, interval, month, year } = payload;

    const template = await prisma.schedule_template.findFirst({
      where: { id: old_block_id, is_deleted: false },
      select: {
        id: true,
        business_unit_id: true,
        month: true,
        year: true,
        instructor_id: true,
        start_time: true,
        end_time: true,
        schedule_type: true,
        instructor_role_id: true,
      },
    });

    if (!template) {
      throw new Error('Template was not found');
    }

    let oldBlock = template;
    if (template.month !== month || template.year !== year) {
      const newBlock = await prisma.schedule_template.create({
        data: {
          used_dates: [],
          month,
          year,
          business_unit_id: template.business_unit_id,
          instructor_id: template.instructor_id,
          start_time: template.start_time,
          end_time: template.end_time,
          schedule_type: template.schedule_type,
          instructor_role_id: template.instructor_role_id,
        },
      });
      oldBlock = newBlock;
    }

    const newStartDateTime = toTemplateDateTime(template.year, template.month, new_start_time);
    const newEndDateTime = new Date(newStartDateTime.getTime() + interval * 60 * 1000);

    const instructor = await prisma.users.findFirst({
      where: {
        id: new_instructor_id,
        business_unit_id: template.business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });
    if (!instructor) {
      throw new Error('Instructor was not found or is not active for this business unit');
    }

    const overlapping = await prisma.schedule_template.findMany({
      where: {
        business_unit_id: template.business_unit_id,
        month: oldBlock.month,
        year: oldBlock.year,
        instructor_id: new_instructor_id,
        is_deleted: false,
        id: { not: oldBlock.id },
        start_time: { lt: newEndDateTime },
        end_time: { gt: newStartDateTime },
      },
      select: { id: true },
    });

    if (overlapping.length > 0) {
      throw new Error('This move would overlap with an existing block for this instructor');
    }

    await prisma.schedule_template.update({
      where: { id: oldBlock.id },
      data: {
        instructor_id: new_instructor_id,
        start_time: newStartDateTime,
        end_time: newEndDateTime,
        updated_at: new Date(),
      },
    });

    return { id: oldBlock.id };
  }

  async deleteTemplate(id: number): Promise<void> {
    const template = await prisma.schedule_template.findFirst({
      where: { id, is_deleted: false },
      select: { id: true },
    });
    if (!template) {
      throw new Error('Template was not found');
    }
    await prisma.schedule_template.update({
      where: { id },
      data: { is_deleted: true },
    });
  }

  async copyFromPreviousMonth(
    payload: CopyScheduleTemplatePayload,
  ): Promise<{ created: number; skipped: boolean; message?: string }> {
    const { business_unit_id, month, year, move_block } = payload;

    // Check if target month has been copied previously (use is_copied flag)
    // const alreadyCopiedCount = await prisma.schedule_template.count({
    //   where: {
    //     business_unit_id,
    //     month,
    //     year,
    //     is_deleted: false,
    //     is_copied: true,
    //   },
    // });

    // if (alreadyCopiedCount > 0) {
    //   return { created: 0, skipped: true, message: 'Template already copied for this month.' };
    // }

    // Find the latest previous month with data
    const latestTemplate = await prisma.schedule_template.findFirst({
      where: {
        business_unit_id,
        is_deleted: false,
        schedule_type: { in: [schedule_type.ROLE, schedule_type.BREAK] },
        OR: [{ year: { lt: year } }, { year: year, month: { lt: month } }],
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      select: { month: true, year: true },
    });

    if (!latestTemplate) {
      return { created: 0, skipped: true, message: 'No previous data found.' };
    }

    const { month: sourceMonth, year: sourceYear } = latestTemplate;

    // Fetch source templates
    const sourceTemplates = await prisma.schedule_template.findMany({
      where: {
        business_unit_id,
        month: sourceMonth,
        year: sourceYear,
        is_deleted: false,
        schedule_type: { in: [schedule_type.ROLE, schedule_type.BREAK] },
      },
    });

    let createdCount = 0;

    for (const t of sourceTemplates) {
      let newStart: Date;
      let newEnd: Date;
      let instructorId: number | null = t.instructor_id;

      if (move_block && t.id === move_block.old_block_id) {
        newStart = toTemplateDateTime(year, month, move_block.new_start_time);
        newEnd = new Date(newStart.getTime() + move_block.interval * 60 * 1000);
        instructorId = move_block.new_instructor_id;
      } else {
        if (t.start_time == null || t.end_time == null) continue;

        // Calculate new start/end times (preserve time, update date to 1st of target month)
        const startH = t.start_time.getHours();
        const startM = t.start_time.getMinutes();
        const startS = t.start_time.getSeconds();

        const endH = t.end_time.getHours();
        const endM = t.end_time.getMinutes();
        const endS = t.end_time.getSeconds();

        newStart = new Date(year, month - 1, 1, startH, startM, startS);
        newEnd = new Date(year, month - 1, 1, endH, endM, endS);
      }

      if (instructorId == null) continue;

      // Check overlap in target month
      const overlapping = await prisma.schedule_template.findFirst({
        where: {
          business_unit_id,
          month,
          year,
          instructor_id: instructorId,
          is_deleted: false,
          start_time: { lt: newEnd },
          end_time: { gt: newStart },
        },
        select: { id: true },
      });

      if (overlapping) {
        continue;
      }

      await prisma.schedule_template.create({
        data: {
          business_unit_id,
          instructor_id: instructorId,
          instructor_role_id: t.instructor_role_id,
          month,
          year,
          start_time: newStart,
          end_time: newEnd,
          schedule_type: t.schedule_type,
          // is_copied: true,
          is_active: true,
          is_deleted: false,
          used_dates: [],
        },
      });

      createdCount++;
    }

    return { created: createdCount, skipped: false };
  }
}
