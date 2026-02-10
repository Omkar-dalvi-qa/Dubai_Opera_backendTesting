import { prisma } from '@/config/prisma';
import { schedule_type } from '@prisma/client';
import { CreateScheduleTemplatePayload, MoveTemplateBlockPayload } from './schedule-template.types';

function parseTimeToMinutes(timeStr: string): { hours: number; minutes: number; seconds: number } {
  const parts = timeStr.trim().split(':');
  const hours = Number.parseInt(parts[0] ?? '0', 10);
  const minutes = Number.parseInt(parts[1] ?? '0', 10);
  const seconds = parts[2] !== undefined ? Number.parseInt(parts[2], 10) : 0;
  if (isNaN(hours) || isNaN(minutes) || isNaN(seconds)) {
    throw new Error(`Invalid time format: ${timeStr}. Use HH:mm or HH:mm:ss`);
  }
  return { hours, minutes, seconds };
}

function toTemplateDateTime(year: number, month: number, timeStr: string): Date {
  const { hours, minutes, seconds } = parseTimeToMinutes(timeStr);
  return new Date(year, month - 1, 1, hours, minutes, seconds, 0);
}

export class ScheduleTemplateService {
  async createScheduleTemplate(payload: CreateScheduleTemplatePayload): Promise<{ created: number }> {
    const { business_unit_id, month, year, slots } = payload;

    const businessUnit = await prisma.business_unit.findFirst({
      where: { id: business_unit_id, is_deleted: false },
      select: { id: true },
    });
    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    const instructorIds = [...new Set(slots.map((s) => s.instructor_id))];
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
    const foundIds = new Set(instructors.map((i) => i.id));
    const missing = instructorIds.filter((id) => !foundIds.has(id));
    if (missing.length > 0) {
      throw new Error(`Instructors not found or not active: ${missing.join(', ')}`);
    }

    const roleIds = [...new Set(slots.filter((s) => s.schedule_type === 'ROLE').map((s) => s.instructor_role_id!).filter(Boolean))];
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
        throw new Error('Instructor role not found or not active');
      }
    }

    const rows = slots.map((slot) => {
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
      } = {
        business_unit_id,
        instructor_id: slot.instructor_id,
        instructor_role_id: slot.schedule_type === 'ROLE' ? (slot.instructor_role_id ?? null) : null,
        month,
        year,
        start_time: startDateTime,
        end_time: endDateTime,
        schedule_type: slot.schedule_type === 'ROLE' ? schedule_type.ROLE : schedule_type.BREAK,
        is_active: true,
        is_deleted: false,
      };
      return row;
    });

    const result = await prisma.schedule_template.createMany({ data: rows });
    return { created: result.count };
  }

  async getByBusinessUnitMonthYear(businessUnitId: number, month: number, year: number) {
    const businessUnit = await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false },
      select: { id: true },
    });
    if (!businessUnit) {
      throw new Error('Business unit not found');
    }
    const templates = await prisma.schedule_template.findMany({
      where: {
        business_unit_id: businessUnitId,
        month,
        year,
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

    const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);
    const courseSchedules = await prisma.course_schedule.findMany({
      where: {
        business_unit_id: businessUnitId,
        date: { gte: startOfMonth, lte: endOfMonth },
        schedule_type: { in: [schedule_type.COURSE, schedule_type.PRIVATE_SESSION] },
        is_deleted: false,
      },
      select: {
        id: true,
        date: true,
        start_time: true,
        end_time: true,
        schedule_type: true,
        course_id: true,
        instructor_id: true,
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

    return { templates, courseSchedules };
  }

  async moveBlock(payload: MoveTemplateBlockPayload): Promise<{ id: number }> {
    const { old_block_id, new_start_time, new_instructor_id, interval } = payload;

    const template = await prisma.schedule_template.findFirst({
      where: { id: old_block_id, is_deleted: false },
      select: { id: true, business_unit_id: true, month: true, year: true },
    });
    if (!template) {
      throw new Error('Template not found');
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
      throw new Error('Instructor not found or not active for this business unit');
    }

    const overlapping = await prisma.schedule_template.findMany({
      where: {
        business_unit_id: template.business_unit_id,
        month: template.month,
        year: template.year,
        instructor_id: new_instructor_id,
        is_deleted: false,
        id: { not: old_block_id },
        start_time: { lt: newEndDateTime },
        end_time: { gt: newStartDateTime },
      },
      select: { id: true },
    });

    if (overlapping.length > 0) {
      throw new Error('Move would overlap with an existing block for this instructor');
    }

    await prisma.schedule_template.update({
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

  async deleteTemplate(id: number): Promise<void> {
    const template = await prisma.schedule_template.findFirst({
      where: { id, is_deleted: false },
      select: { id: true },
    });
    if (!template) {
      throw new Error('Template not found');
    }
    await prisma.schedule_template.update({
      where: { id },
      data: { is_deleted: true },
    });
  }
}
