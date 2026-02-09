import { prisma } from '@/config/prisma';
import { schedule_type, product_type, schedule_Status, course_schedule_transaction_status } from '@prisma/client';
import moment from 'moment';
import { CellData, CreateSchedulePayload, ReassignSchedulePayload, ScheduleDetails } from './roaster.types';
import crypto from 'crypto';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class RoasterService {
  async getRoasterData(
    user: AuthenticatedRequest['user'],
    businessUnitId: number,
    instructorIds: number[],
  ): Promise<CellData[]> {
    // console.log('businessUnitId ====>', businessUnitId);  
    if (!businessUnitId) {
      throw new Error('business_unit_id is required');
    }

    // console.log('user ====>', user)
    let finalInstructorIds = user.is_instructor ? [user.id] : instructorIds;
    const includeUnassigned = (!instructorIds || instructorIds.length === 0) && !user.is_instructor;

    if (includeUnassigned) {
      const instructors = await prisma.users.findMany({
        where: {
          business_unit_id: businessUnitId,
          is_deleted: false,
          is_active: true,
          is_instructor: true,
        },
        select: {
          id: true,
        },
      });

      finalInstructorIds = instructors.map(instructor => instructor.id);
    }

    // Get today's date at start of day
    const today = moment().startOf('day').toDate();

    // When includeUnassigned, get schedules for finalInstructorIds OR instructor_id null; otherwise filter by finalInstructorIds only
    const instructorCondition = includeUnassigned
      ? { OR: [{ instructor_id: { in: finalInstructorIds } }, { instructor_id: null }] }
      : { instructor_id: { in: finalInstructorIds } };

    // Build where clause
    const whereClause: any = {
      business_unit_id: businessUnitId,
      ...instructorCondition,
      is_deleted: false,
      date: {
        gte: today,
      },
      OR: [
        // For COURSE type, only include booked schedules
        {
          schedule_type: schedule_type.COURSE,
          schedule_Status: schedule_Status.BOOKED,
        },
        // For other types, include all
        {
          schedule_type: schedule_type.ROLE,
        },
        {
          schedule_type: schedule_type.PRIVATE_SESSION,
        },
      ],
    };

    const schedules = await prisma.course_schedule.findMany({
      where: whereClause,
      select: {
        id: true,
        date: true,
        time_slot_id: true,
        instructor: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
          },
        },
        schedule_type: true,
        course: {
          select: {
            id: true,
            name: true,
          },
        },
        instructor_role: {
          select: {
            id: true,
            name: true,
          },
        },
        customer_name: true,
        customer_email: true,
        customer_phone: true,
        is_paid: true,
        schedule_Status: true,
        courseScheduleTransactionMappers: {
          where: {
            is_deleted: false,
            is_active: true,
            status: {
              notIn: [course_schedule_transaction_status.CANCELLED, course_schedule_transaction_status.POSTPONED],
            },
          },
          select: {
            id: true,
          }
        }
      },
      orderBy: [
        { date: 'asc' },
        { time_slot_id: 'asc' },
      ],
    });

    const cellData: CellData[] = schedules.map((schedule) => {
      return {
        course_schedule_id: schedule.id,
        date: moment(schedule.date).format('YYYY-MM-DD'),
        timeSlotId: schedule.time_slot_id ?? 0,
        instructor: schedule.instructor ? {
          id: schedule.instructor.id,
          name: `${schedule.instructor.first_name} ${schedule.instructor.last_name}`,
        } : null,
        schedule_type: schedule.schedule_type as 'COURSE' | 'ROLE' | 'PRIVATE_SESSION',
        course: schedule.schedule_type === schedule_type.COURSE && schedule.course
          ? {
            id: schedule.course.id,
            name: schedule.course.name,
          }
          : null,
        role: schedule.schedule_type === schedule_type.ROLE && schedule.instructor_role
          ? {
            id: schedule.instructor_role.id,
            name: schedule.instructor_role.name,
          }
          : null,
        private_session: schedule.schedule_type === schedule_type.PRIVATE_SESSION
          ? {
            customer_name: schedule.customer_name || '',
            customer_email: schedule.customer_email || '',
            customer_phone: schedule.customer_phone || '',
            is_paid: schedule.is_paid || false,
          }
          : null,
        schedule_Status: schedule.schedule_Status,
        students_count: schedule.courseScheduleTransactionMappers.length,
      };
    });

    return cellData;
  }

  async getScheduleDetails(scheduleId: number): Promise<ScheduleDetails | null> {
    const schedule = await prisma.course_schedule.findFirst({
      where: { id: scheduleId, is_deleted: false },
      select: {
        id: true,
        date: true,
        schedule_type: true,
        schedule_Status: true,
        customer_name: true,
        customer_email: true,
        customer_phone: true,
        is_paid: true,
        time_slot: {
          select: {
            id: true,
            start_time: true,
            end_time: true,
          },
        },
        instructor: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
          },
        },
        course: {
          select: { id: true, name: true },
        },
        instructor_role: {
          select: { id: true, name: true },
        },
        courseScheduleTransactionMappers: {
          where: { is_deleted: false, is_active: true },
          select: {
            status: true,
            customer: {
              select: { id: true, name: true, email: true, phone: true },
            },
            transaction: {
              select: {
                id: true,
                user: { select: { id: true, first_name: true, last_name: true, email: true } },
                customer: { select: { id: true, name: true, email: true, phone: true } },
              },
            },
          },
        },
      },
    });
    if (!schedule) return null;

    const timeSlot = schedule.time_slot;
    const startTime = timeSlot?.start_time ? moment(timeSlot.start_time).format('HH:mm') : '';
    const endTime = timeSlot?.end_time ? moment(timeSlot.end_time).format('HH:mm') : '';

    const students = schedule.courseScheduleTransactionMappers.map((m) => {
      const cust = m.customer;
      const txn = m.transaction;
      const txnCustomer = txn?.customer;
      const hasStudent = cust?.name != null || cust?.email != null || cust?.phone != null;
      const customer_name = hasStudent ? (cust?.name ?? '') : (txnCustomer?.name ?? '');
      const customer_email = hasStudent ? (cust?.email ?? null) : (txnCustomer?.email ?? null);
      const customer_phone = hasStudent ? (cust?.phone ?? null) : (txnCustomer?.phone ?? null);
      let payer_name: string | null = null;
      let payer_email: string | null = null;
      if (txn?.user) {
        payer_name = [txn.user.first_name, txn.user.last_name].filter(Boolean).join(' ') || txn.user.email || null;
        payer_email = txn.user.email ?? null;
      }
      if ((!payer_name || !payer_email) && txnCustomer) {
        if (!payer_name) payer_name = txnCustomer.name;
        if (!payer_email) payer_email = txnCustomer.email ?? null;
      }
      return {
        customer_id: cust?.id ?? null,
        customer_name,
        customer_email,
        customer_phone,
        transaction_id: txn?.id ?? null,
        payer_name,
        payer_email,
        status: m.status,
      };
    });

    return {
      id: schedule.id,
      date: moment(schedule.date).format('YYYY-MM-DD'),
      time_slot: {
        id: timeSlot?.id ?? 0,
        start_time: startTime,
        end_time: endTime,
      },
      instructor: schedule.instructor
        ? { id: schedule.instructor.id, name: `${schedule.instructor.first_name ?? ''} ${schedule.instructor.last_name ?? ''}`.trim() || 'Instructor' }
        : null,
      schedule_type: schedule.schedule_type as 'COURSE' | 'ROLE' | 'PRIVATE_SESSION',
      course: schedule.course ? { id: schedule.course.id, name: schedule.course.name } : null,
      role: schedule.instructor_role ? { id: schedule.instructor_role.id, name: schedule.instructor_role.name } : null,
      private_session: schedule.schedule_type === schedule_type.PRIVATE_SESSION
        ? {
            customer_name: schedule.customer_name ?? '',
            customer_email: schedule.customer_email ?? null,
            customer_phone: schedule.customer_phone ?? null,
            is_paid: schedule.is_paid ?? false,
          }
        : null,
      schedule_Status: String(schedule.schedule_Status),
      students,
    };
  }

  async deleteSchedule(scheduleId: number): Promise<{ id: number }> {
    const schedule = await prisma.course_schedule.findFirst({
      where: { id: scheduleId, is_deleted: false },
      select: { id: true, schedule_type: true },
    });
    if (!schedule) {
      throw new Error('Schedule not found');
    }
    if (schedule.schedule_type !== schedule_type.ROLE) {
      throw new Error('Only ROLE schedules can be deleted');
    }
    await prisma.course_schedule.update({
      where: { id: scheduleId },
      data: { is_deleted: true, updated_at: new Date() },
    });
    return { id: scheduleId };
  }

  async createSchedule(payload: CreateSchedulePayload) {
    const { business_unit_id, instructor_id, schedule_type: scheduleType, cells } = payload;

    // Common validation
    if (!business_unit_id || !instructor_id || !scheduleType) {
      throw new Error('business_unit_id, instructor_id, and schedule_type are required');
    }

    if (!cells || cells.length === 0) {
      throw new Error('At least one cell is required');
    }

    // Validate business unit
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate instructor
    const instructor = await prisma.users.findFirst({
      where: {
        id: instructor_id,
        business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });

    if (!instructor) {
      throw new Error('Instructor not found or not active');
    }

    // Validate time slots exist
    const timeSlotIds = Array.from(new Set(cells.map(cell => cell.timeSlotId)));
    const timeSlots = await prisma.time_slot_range.findMany({
      where: {
        id: { in: timeSlotIds },
        is_deleted: false,
      },
      select: { id: true },
    });

    if (timeSlots.length !== timeSlotIds.length) {
      const missingIds = timeSlotIds.filter(id => !timeSlots.some(ts => ts.id === id));
      throw new Error(`Time slots not found: ${missingIds.join(', ')}`);
    }

    // Type-specific validation and data preparation
    let groupIdentifierKey: string;
    let scheduleRows: any[];

    if (scheduleType === 'ROLE') {
      // Validate ROLE specific fields
      if (!payload.role_id) {
        throw new Error('role_id is required for ROLE schedules');
      }

      // Validate role
      const role = await prisma.business_unit_instructor_roles.findFirst({
        where: {
          id: payload.role_id,
          business_unit_id,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });

      if (!role) {
        throw new Error('Instructor role not found or not active');
      }

      groupIdentifierKey = `ROLE-${instructor_id}-${payload.role_id}-${crypto.randomUUID()}`;
      const isActive = payload.is_active !== undefined ? payload.is_active : true;

      scheduleRows = cells.map(cell => {
        const date = moment(cell.date, 'YYYY-MM-DD', true).toDate();
        if (!moment(date).isValid()) {
          throw new Error(`Invalid date format: ${cell.date}. Expected YYYY-MM-DD`);
        }

        return {
          business_unit_id,
          instructor_id,
          time_slot_id: cell.timeSlotId,
          group_identifier_key: groupIdentifierKey,
          date,
          schedule_type: schedule_type.ROLE,
          instructor_role_id: payload.role_id,
          course_id: null,
          customer_name: null,
          customer_email: null,
          customer_phone: null,
          is_paid: false,
          is_active: isActive,
          schedule_Status: schedule_Status.SCHEDULED,
          is_deleted: false,
        };
      });
    } else if (scheduleType === 'PRIVATE_SESSION') {
      // Validate PRIVATE_SESSION specific fields
      if (!payload.course_id || !payload.customer_name) {
        throw new Error('course_id and customer_name are required for PRIVATE_SESSION schedules');
      }

      // Validate course
      const course = await prisma.product.findFirst({
        where: {
          id: payload.course_id,
          business_unit_id,
          product_type: product_type.COURSE,
          is_deleted: false,
        },
        select: { id: true },
      });

      if (!course) {
        throw new Error('Course not found for the selected business unit');
      }

      groupIdentifierKey = `PRIVATE-${instructor_id}-${payload.course_id}-${crypto.randomUUID()}`;

      scheduleRows = cells.map(cell => {
        const date = moment(cell.date, 'YYYY-MM-DD', true).toDate();
        if (!moment(date).isValid()) {
          throw new Error(`Invalid date format: ${cell.date}. Expected YYYY-MM-DD`);
        }

        return {
          business_unit_id,
          instructor_id,
          time_slot_id: cell.timeSlotId,
          group_identifier_key: groupIdentifierKey,
          date,
          schedule_type: schedule_type.PRIVATE_SESSION,
          instructor_role_id: null,
          course_id: payload.course_id,
          customer_name: payload.customer_name,
          customer_email: payload.email || null,
          customer_phone: payload.phone || null,
          is_paid: payload.is_paid || false,
          is_active: true,
          schedule_Status: schedule_Status.BOOKED,
          is_deleted: false,
        };
      });
    } else {
      throw new Error(`Unsupported schedule_type: ${scheduleType}. Only ROLE and PRIVATE_SESSION are supported`);
    }

    const result = await prisma.course_schedule.createMany({
      data: scheduleRows,
    });

    return { created: result.count };
  }

  async reassignSchedule(payload: ReassignSchedulePayload) {
    const {
      business_unit_id,
      old_date,
      old_time_slot_id,
      old_instructor_id,
      schedule_type: scheduleType,
      new_time_slot_id,
      new_instructor_id,
      new_date,
    } = payload;

    // Validation (old_instructor_id can be 0 for unassigned)
    if (!business_unit_id || !old_date || !old_time_slot_id || old_instructor_id == null || old_instructor_id === undefined || !scheduleType) {
      throw new Error('business_unit_id, old_date, old_time_slot_id, old_instructor_id, and schedule_type are required');
    }

    if (!new_time_slot_id || !new_instructor_id || !new_date) {
      throw new Error('new_time_slot_id, new_instructor_id, and new_date are required');
    }

    // Validate business unit
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate old instructor (skip when 0 = unassigned)
    if (old_instructor_id !== 0) {
      const oldInstructor = await prisma.users.findFirst({
        where: {
          id: old_instructor_id,
          business_unit_id,
          is_deleted: false,
          is_active: true,
          is_instructor: true,
        },
        select: { id: true },
      });

      if (!oldInstructor) {
        throw new Error('Old instructor not found or not active');
      }
    }

    // Validate new instructor
    const newInstructor = await prisma.users.findFirst({
      where: {
        id: new_instructor_id,
        business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });

    if (!newInstructor) {
      throw new Error('New instructor not found or not active');
    }

    // Parse dates
    const oldDate = moment(old_date, 'YYYY-MM-DD', true).startOf('day').toDate();
    const newDate = moment(new_date, 'YYYY-MM-DD', true).startOf('day').toDate();

    if (!moment(oldDate).isValid() || !moment(newDate).isValid()) {
      throw new Error('Invalid date format. Expected YYYY-MM-DD');
    }

    // Check if target slot (new_date, new_time_slot_id) already has ROLE entry for new_instructor_id
    const existingRoleAtTarget = await prisma.course_schedule.findMany({
      where: {
        business_unit_id,
        instructor_id: new_instructor_id,
        time_slot_id: new_time_slot_id,
        date: newDate,
        schedule_type: schedule_type.ROLE,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (existingRoleAtTarget.length > 0 && !payload.confirm_overwrite) {
      return {
        requires_confirmation: true,
        conflict: {
          message: 'The target slot already has a ROLE assignment for this instructor.',
          count: existingRoleAtTarget.length,
        },
      };
    }

    // If user confirmed, mark existing ROLE entries at target slot as deleted before reassigning
    if (existingRoleAtTarget.length > 0 && payload.confirm_overwrite) {
      await prisma.course_schedule.updateMany({
        where: { id: { in: existingRoleAtTarget.map((s) => s.id) } },
        data: { is_deleted: true },
      });
    }

    // Build where clause to find the old schedule record(s) (old_instructor_id 0 = unassigned → instructor_id null)
    const whereClause: any = {
      business_unit_id,
      instructor_id: old_instructor_id === 0 ? null : old_instructor_id,
      time_slot_id: old_time_slot_id,
      date: oldDate,
      schedule_type: scheduleType === 'ROLE' ? schedule_type.ROLE : scheduleType === 'PRIVATE_SESSION' ? schedule_type.PRIVATE_SESSION : schedule_type.COURSE,
      is_deleted: false,
    };

    // Find the old schedule record(s)
    const oldSchedules = await prisma.course_schedule.findMany({
      where: whereClause,
    });

    if (oldSchedules.length === 0 || !oldSchedules[0]) {
      throw new Error('Schedule record not found');
    }

    // Get the first schedule to copy its properties
    const oldSchedule = oldSchedules[0];

    // Block reassigning a booked COURSE/PRIVATE_SESSION to a target that already has another booked COURSE/PRIVATE_SESSION for the same instructor
    const isBookedCourseOrPrivate =
      (oldSchedule.schedule_type === schedule_type.COURSE || oldSchedule.schedule_type === schedule_type.PRIVATE_SESSION)

    if (isBookedCourseOrPrivate) {
      const existingBookedAtTarget = await prisma.course_schedule.findMany({
        where: {
          business_unit_id,
          instructor_id: new_instructor_id,
          time_slot_id: new_time_slot_id,
          date: newDate,
          schedule_type: { in: [schedule_type.COURSE, schedule_type.PRIVATE_SESSION] },
          schedule_Status: schedule_Status.BOOKED,
          is_deleted: false,
        },
        select: { id: true },
      });

      if (existingBookedAtTarget.length > 0) {
        throw new Error(
          'Cannot reassign: the target slot already has a booked course or private session for this instructor.',
        );
      }
    }

    // Mark old records as deleted
    // await prisma.course_schedule.updateMany({
    //   where: {
    //     id: { in: oldSchedules.map(s => s.id) },
    //   },
    //   data: {
    //     is_deleted: true,
    //   },
    // });

    // Create new schedule record(s) with new values
    // If schedules were grouped, maintain the group_identifier_key
    const groupIdentifierKey = oldSchedule.group_identifier_key || `REASSIGNED-${new_instructor_id}-${new_time_slot_id}-${crypto.randomUUID()}`;

    const updatedScheduleData = {
      business_unit_id,
      instructor_id: new_instructor_id,
      time_slot_id: new_time_slot_id,
      group_identifier_key: groupIdentifierKey,
      date: newDate,
      schedule_type: oldSchedule.schedule_type,
      instructor_role_id: oldSchedule.instructor_role_id,
      course_id: oldSchedule.course_id,
      customer_name: oldSchedule.customer_name,
      customer_email: oldSchedule.customer_email,
      customer_phone: oldSchedule.customer_phone,
      is_paid: oldSchedule.is_paid,
      is_active: oldSchedule.is_active,
      schedule_Status: oldSchedule.schedule_Status,
      is_deleted: false,
    };

    // const result = await prisma.course_schedule.createMany({
    //   data: oldSchedules.map(() => newScheduleData),
    // });

    const result = await prisma.course_schedule.updateMany({
      where: {
        id: { in: oldSchedules.map(s => s.id) },
      },
      data: updatedScheduleData,
    });

    return {
      deleted: oldSchedules.length,
      created: result.count,
    };
  }
}
