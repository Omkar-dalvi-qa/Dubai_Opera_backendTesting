import { prisma } from '@/config/prisma';
import {
  CreateSchedulesPayload,
  DeleteSchedulesPayload,
  getAllSchedulesPayload,
  MoveSchedulePayload,
  UpdateSchedulePayload,
  ScheduleDetails,
} from './scheduler.types';
import { product_status, product_type, schedule_Status, schedule_type } from '@prisma/client';
import moment from 'moment';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class SchedulerService {
  async createSchedule(payload: CreateSchedulesPayload) {

    const { business_unit_id, course_id, cells, block } = payload;

    if (!business_unit_id || !course_id) {
      throw new Error('business_unit_id and course_id are required');
    }

    if (!cells || cells.length === 0) {
      throw new Error('At least one cell is required');
    }

    if (!block) {
      throw new Error('Schedule block is required');
    }

    const scheduleType = block.type;

    // For COURSE schedules, dates come from the course itself, not from the block
    // For other types, dates come from the block
    let startDate: moment.Moment;
    let endDate: moment.Moment;

    if (scheduleType === 'COURSE') {
      // Dates will be fetched from course later, skip validation here
      startDate = moment().startOf('day'); // Placeholder, will be replaced
      endDate = moment().startOf('day'); // Placeholder, will be replaced
    } else {
      if (!(block as any).start_date || !(block as any).end_date) {
        throw new Error('Start Date and End Date are required');
      }
      startDate = moment((block as any).start_date, 'YYYY-MM-DD', true).startOf('day');
      endDate = moment((block as any).end_date, 'YYYY-MM-DD', true).startOf('day');

      if (!startDate.isValid() || !endDate.isValid()) {
        throw new Error('Start Date and End Date must be valid dates (YYYY-MM-DD)');
      }

      if (startDate.isAfter(endDate)) {
        throw new Error('Start Date cannot be after End Date');
      }
    }

    let daysOfWeek: number[] = [];
    if (scheduleType === 'PRIVATE_SESSION') {
      daysOfWeek =
        Array.isArray((block as any).days_of_week) && (block as any).days_of_week.length > 0
          ? (block as any).days_of_week
          : [0, 1, 2, 3, 4, 5, 6];
    } else if (scheduleType === 'ROLE') {
      daysOfWeek = (block as any).days_of_week || [];
      if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) {
        throw new Error('Days of Week are required');
      }
    }
    // For COURSE, daysOfWeek is not needed as we'll generate all dates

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

    const course = await prisma.product.findFirst({
      where: {
        id: course_id,
        business_unit_id,
        product_type: product_type.COURSE,
        is_deleted: false,
      },
      select: {
        id: true,
        start_date: true,
        end_date: true,
      },
    });

    if (!course) {
      throw new Error('Course not found for the selected Business Unit');
    }

    if (scheduleType === 'COURSE' && (block as any).course_id !== course_id) {
      throw new Error('Course ID does not match selected course');
    }

    // For COURSE schedules, use course's start_date and end_date
    let actualStartDate = startDate;
    let actualEndDate = endDate;
    if (scheduleType === 'COURSE') {
      if (!course.start_date || !course.end_date) {
        throw new Error('Course must have Start Date and End Date configured');
      }
      actualStartDate = moment(course.start_date).startOf('day');
      actualEndDate = moment(course.end_date).startOf('day');

      if (!actualStartDate.isValid() || !actualEndDate.isValid()) {
        throw new Error('Course Start Date and End Date must be valid dates');
      }

      if (actualStartDate.isAfter(actualEndDate)) {
        throw new Error('Course Start Date cannot be after End Date');
      }
    }

    const uniqueInstructorIds = Array.from(new Set(cells.map(cell => cell.instructor_id)));
    const instructors = await prisma.users.findMany({
      where: {
        id: { in: uniqueInstructorIds },
        business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });

    if (instructors.length !== uniqueInstructorIds.length) {
      throw new Error('One or more instructors are invalid for the selected Business Unit');
    }

    if (scheduleType === 'ROLE') {
      const roleId = (block as any).role_id;
      if (!roleId) {
        throw new Error('Role ID is required for ROLE schedules');
      }

      const instructorRole = await prisma.business_unit_instructor_roles.findFirst({
        where: {
          id: roleId,
          business_unit_id,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });

      if (!instructorRole) {
        throw new Error('Instructor role not found for the selected Business Unit');
      }
    }

    if (scheduleType === 'PRIVATE_SESSION' && !(block as any).customer_name) {
      throw new Error('Customer Name is required for Private Sessions');
    }

    // For COURSE schedules, generate dates for all days of the week
    // For other types, use the provided days_of_week
    let dates: Date[] = [];
    if (scheduleType === 'COURSE') {
      // Generate all dates between start_date and end_date (all days)
      const cursor = actualStartDate.clone();
      while (cursor.isSameOrBefore(actualEndDate)) {
        dates.push(cursor.toDate());
        cursor.add(1, 'day');
      }
    } else {
      // Use the provided days_of_week for ROLE and PRIVATE_SESSION
      const daySet = new Set(daysOfWeek);
      const cursor = actualStartDate.clone();
      while (cursor.isSameOrBefore(actualEndDate)) {
        if (daySet.has(cursor.day())) {
          dates.push(cursor.toDate());
        }
        cursor.add(1, 'day');
      }
    }

    if (dates.length === 0) {
      throw new Error('No dates match the selected Days of Week in the given range');
    }

    const scheduleRows = cells.flatMap(cell => {
      const groupIdentifierKey = `${cell.time_slot_id}-${cell.instructor_id}-${crypto.randomUUID()}`;
      return dates.map(date => ({
        business_unit_id,
        instructor_id: cell.instructor_id,
        time_slot_id: cell.time_slot_id,
        group_identifier_key: groupIdentifierKey,
        date,
        schedule_type: scheduleType,
        course_id: scheduleType === 'COURSE' ? (block as any).course_id : scheduleType === 'PRIVATE_SESSION' ? course_id : null,
        instructor_role_id: scheduleType === 'ROLE' ? (block as any).role_id : null,
        customer_name: scheduleType === 'PRIVATE_SESSION' ? (block as any).customer_name : null,
        customer_email: scheduleType === 'PRIVATE_SESSION' ? (block as any).email ?? null : null,
        customer_phone: scheduleType === 'PRIVATE_SESSION' ? (block as any).phone ?? null : null,
        is_paid: scheduleType === 'PRIVATE_SESSION' ? (block as any).paid ?? false : false,
        is_active: scheduleType === 'PRIVATE_SESSION' ? true : (block as any).is_active ?? true,
        is_deleted: false,
        schedule_Status: scheduleType === 'COURSE' ? schedule_Status.SCHEDULED : schedule_Status.BOOKED,
      }));
    });

    const result = await prisma.course_schedule.createMany({
      data: scheduleRows,
    });

    return { created: result.count };

  }

  async getAllSchedules(payload: getAllSchedulesPayload) {

    const { business_unit_id, course_id } = payload;

    if (!business_unit_id) {
      throw new Error('Business Unit ID is required');
    }

    const schedules = await prisma.course_schedule.findMany({
      where: {
        business_unit_id,
        is_deleted: false,
        OR: [
          { course_id: course_id ?? undefined }, // match selected course
          { course_id: null },                   // allow unassigned schedules
        ],
      },
      include: {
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
      },
      orderBy: [
        { date: 'asc' },
        { id: 'asc' },
      ],
    });

    const cellDataMap = new Map<string, Map<string, any>>();

    for (const schedule of schedules) {
      const cellKey = `${schedule.time_slot_id}-${schedule.instructor_id}`;
      const groupKey = schedule.group_identifier_key || `row-${schedule.id}`;

      let groupMap = cellDataMap.get(cellKey);
      if (!groupMap) {
        groupMap = new Map();
        cellDataMap.set(cellKey, groupMap);
      }

      let group = groupMap.get(groupKey);
      if (!group) {
        group = {
          id: groupKey,
          type: schedule.schedule_type,
          time_slot_id: schedule.time_slot_id,
          instructor_id: schedule.instructor_id,
          dates: [] as Date[],
          course_id: schedule.course?.id ?? null,
          course_name: schedule.course?.name ?? null,
          role_id: schedule.instructor_role?.id ?? null,
          role_name: schedule.instructor_role?.name ?? null,
          customer_name: schedule.customer_name ?? null,
          email: schedule.customer_email ?? null,
          phone: schedule.customer_phone ?? null,
          paid: schedule.is_paid ?? false,
          is_active: schedule.is_active ?? true,
        };
        groupMap.set(groupKey, group);
      }

      group.dates.push(schedule.date);
    }

    const cell_data: Record<string, any[]> = {};

    for (const [cellKey, groupMap] of cellDataMap.entries()) {
      cell_data[cellKey] = Array.from(groupMap.values()).map(group => {
        const dates = group.dates.sort((a: Date, b: Date) => a.getTime() - b.getTime());
        const startDate = dates[0];
        const endDate = dates[dates.length - 1];
        const daysOfWeek = Array.from(
          new Set<number>(dates.map((date: Date) => moment(date).day())),
        ).sort((a, b) => a - b);

        return {
          id: group.id,
          type: group.type,
          time_slot_id: group.time_slot_id,
          instructor_id: group.instructor_id,
          start_date: moment(startDate).format('YYYY-MM-DD'),
          end_date: moment(endDate).format('YYYY-MM-DD'),
          days_of_week: daysOfWeek,
          course_id: group.course_id,
          course_name: group.course_name,
          is_active: group.is_active,
          role_id: group.role_id,
          role_name: group.role_name,
          customer_name: group.customer_name,
          email: group.email,
          phone: group.phone,
          paid: group.paid,
        };
      });
    }

    return {
      business_unit_id,
      course_id,
      cell_data,
    };

  }

  async getBlockScheduleDetails(
    business_unit_id: number,
    course_id: number | null,
    block_id: string,
  ): Promise<ScheduleDetails[]> {
    const rowMatch = block_id.match(/^row-(\d+)$/);
    const orConditions: any[] = [{ group_identifier_key: block_id }];
    if (rowMatch && rowMatch[1] != null) {
      orConditions.push({ id: Number.parseInt(rowMatch[1], 10) });
    }
    const whereClause: any = {
      business_unit_id,
      is_deleted: false,
      OR: orConditions,
    };
    if (course_id != null) {
      whereClause.course_id = course_id;
    }
    const schedules = await prisma.course_schedule.findMany({
      where: whereClause,
      orderBy: [{ date: 'asc' }, { time_slot_id: 'asc' }],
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

    return schedules.map((schedule) => {
      const timeSlot = schedule.time_slot;
      const startTime = timeSlot?.start_time ? moment(timeSlot.start_time).format('HH:mm') : '';
      const endTime = timeSlot?.end_time ? moment(timeSlot.end_time).format('HH:mm') : '';
      const students = schedule.courseScheduleTransactionMappers.map((m: any) => {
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
          status: m.status ?? '',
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
          ? {
            id: schedule.instructor.id,
            name: `${schedule.instructor.first_name ?? ''} ${schedule.instructor.last_name ?? ''}`.trim() || 'Instructor',
          }
          : null,
        schedule_type: schedule.schedule_type as 'COURSE' | 'ROLE' | 'PRIVATE_SESSION',
        course: schedule.course ? { id: schedule.course.id, name: schedule.course.name } : null,
        role: schedule.instructor_role ? { id: schedule.instructor_role.id, name: schedule.instructor_role.name } : null,
        private_session:
          schedule.schedule_type === schedule_type.PRIVATE_SESSION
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
    });
  }

  async deleteSchedules(payload: DeleteSchedulesPayload) {

    const { business_unit_id, course_id, block_ids, cells } = payload;

    if (!business_unit_id || !course_id) {
          throw new Error('Business Unit ID and Course ID are required');
    }

    const hasBlockIds = Array.isArray(block_ids) && block_ids.length > 0;
    const hasCells = Array.isArray(cells) && cells.length > 0;

    if (!hasBlockIds && !hasCells) {
      throw new Error('Block IDs or Cells are required');
    }

    const orConditions: any[] = [];

    if (hasBlockIds) {
      orConditions.push({
        group_identifier_key: {
          in: block_ids!,
        },
      });
    }

    if (hasCells) {
      orConditions.push(
        ...cells!.map(cell => ({
          time_slot_id: cell.time_slot_id,
          instructor_id: cell.instructor_id,
        })),
      );
    }

    const result = await prisma.course_schedule.updateMany({
      where: {
        business_unit_id,
        is_deleted: false,
        OR: orConditions,
      },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return { deleted: result.count };

  }

  async moveSchedule(payload: MoveSchedulePayload) {

    const {
      business_unit_id,
      course_id,
      block_id,
      target_time_slot_id,
      target_instructor_id,
    } = payload;

    if (!business_unit_id || !course_id || !block_id) {
      throw new Error('Business Unit ID, Course ID and Block ID are required');
    }

    if (!target_time_slot_id || !target_instructor_id) {
      throw new Error('Target Time Slot ID and Target Instructor ID are required');
    }

    const rowIdMatch = block_id.startsWith('row-')
      ? Number.parseInt(block_id.replace('row-', ''), 10)
      : null;

    const schedulesToMove = await prisma.course_schedule.findMany({
      where: {
        business_unit_id,
        is_deleted: false,
        ...(rowIdMatch
          ? { id: rowIdMatch }
          : { group_identifier_key: block_id }),
      },
      select: {
        id: true,
        date: true,
        time_slot_id: true,
        instructor_id: true,
        group_identifier_key: true,
        schedule_type: true,
      },
    });

    if (schedulesToMove.length === 0) {
      throw new Error('Schedule block not found');
    }

    const isSameCell = schedulesToMove.every(
      row =>
        row.time_slot_id === target_time_slot_id &&
        row.instructor_id === target_instructor_id,
    );

    if (isSameCell) {
      return { moved: 0 };
    }

    // const targetTimeSlot = await prisma.product_time_slot.findFirst({
    //   where: {
    //     id: target_time_slot_id,
    //     product_id: course_id,
    //     is_deleted: false,
    //     is_active: true,
    //   },
    //   select: { id: true },
    // });

    // if (!targetTimeSlot) {
    //   throw new Error('Target time slot is invalid for the selected course');
    // }

    const targetInstructor = await prisma.users.findFirst({
      where: {
        id: target_instructor_id,
        business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
      },
      select: { id: true },
    });

    if (!targetInstructor) {
      throw new Error('Target instructor is invalid for the selected Business Unit');
    }

    const datesToMove = schedulesToMove.map(row => row.date);
    const scheduleIds = schedulesToMove.map(row => row.id);
    const groupIdentifierKey = schedulesToMove[0]?.group_identifier_key ?? null;

    const conflicting = await prisma.course_schedule.findFirst({
      where: {
        business_unit_id,
        is_deleted: false,
        time_slot_id: target_time_slot_id,
        instructor_id: target_instructor_id,
        date: { in: datesToMove },
        ...(groupIdentifierKey
          ? { group_identifier_key: { not: groupIdentifierKey } }
          : { id: { notIn: scheduleIds } }),
      },
      select: { id: true },
    });

    if (conflicting) {
      throw new Error('Target cell already has a schedule for one or more dates');
    }

    const result = await prisma.course_schedule.updateMany({
      where: {
        id: { in: scheduleIds },
      },
      data: {
        time_slot_id: target_time_slot_id,
        instructor_id: target_instructor_id,
      },
    });

    return { moved: result.count };

  }

  async updateSchedule(payload: UpdateSchedulePayload) {

    const { business_unit_id, course_id, block_id, block } = payload;

    if (!business_unit_id || !block_id) {
      throw new Error('Business Unit ID, Course ID and Block ID are required');
    }

    if (!block) {
      throw new Error('Schedule block is required');
    }

    const scheduleType = block.type;
    const rowIdMatch = block_id.startsWith('row-')
      ? Number.parseInt(block_id.replace('row-', ''), 10)
      : null;

    const schedulesToUpdate = await prisma.course_schedule.findMany({
      where: {
        business_unit_id,
        is_deleted: false,
        OR: [
          { course_id: course_id ?? undefined }, // match selected course
          { course_id: null },                   // allow unassigned schedules
        ],
        ...(rowIdMatch
          ? { id: rowIdMatch }
          : { group_identifier_key: block_id }),
      },
      select: {
        id: true,
        instructor_id: true,
        time_slot_id: true,
        schedule_type: true,
        group_identifier_key: true,
      },
    });

    if (schedulesToUpdate.length === 0) {
      throw new Error('Schedule block not found');
    }

    const existingScheduleType = schedulesToUpdate[0]?.schedule_type;
    if (existingScheduleType !== scheduleType) {
      throw new Error('Schedule type mismatch for this block');
    }

    const uniqueTimeSlotIds = Array.from(
      new Set(schedulesToUpdate.map(row => row.time_slot_id)),
    );
    const uniqueInstructorIds = Array.from(
      new Set(schedulesToUpdate.map(row => row.instructor_id)),
    );

    if (uniqueTimeSlotIds.length !== 1 || uniqueInstructorIds.length !== 1) {
      throw new Error('Cannot update a block that spans multiple cells');
    }

    const timeSlotId = uniqueTimeSlotIds[0];
    const instructorId = uniqueInstructorIds[0];

    // For COURSE schedules, fetch dates from the course
    let actualStartDate: moment.Moment;
    let actualEndDate: moment.Moment;
    let dates: Date[] = [];

    if (scheduleType === 'COURSE') {
      if (!course_id) {
        throw new Error('Course ID is required for COURSE schedules');
      }

      const course = await prisma.product.findFirst({
        where: {
          id: course_id,
          business_unit_id,
          product_type: product_type.COURSE,
          is_deleted: false,
        },
        select: {
          id: true,
          start_date: true,
          end_date: true,
        },
      });

      if (!course) {
            throw new Error('Course not found for the selected Business Unit');
      }

      if (!course.start_date || !course.end_date) {
        throw new Error('Course must have Start Date and End Date configured');
      }

      actualStartDate = moment(course.start_date).startOf('day');
      actualEndDate = moment(course.end_date).startOf('day');

      if (!actualStartDate.isValid() || !actualEndDate.isValid()) {
        throw new Error('Course Start Date and End Date must be valid dates');
      }

      if (actualStartDate.isAfter(actualEndDate)) {
        throw new Error('Course Start Date cannot be after End Date');
      }

      // Generate all dates between start_date and end_date (all days)
      const cursor = actualStartDate.clone();
      while (cursor.isSameOrBefore(actualEndDate)) {
        dates.push(cursor.toDate());
        cursor.add(1, 'day');
      }
    } else {
      // For ROLE and PRIVATE_SESSION, use dates from the block
      if (!(block as any).start_date || !(block as any).end_date) {
        throw new Error('Start Date and End Date are required');
      }

      actualStartDate = moment((block as any).start_date, 'YYYY-MM-DD', true).startOf('day');
      actualEndDate = moment((block as any).end_date, 'YYYY-MM-DD', true).startOf('day');

      if (!actualStartDate.isValid() || !actualEndDate.isValid()) {
        throw new Error('Start Date and End Date must be valid dates (YYYY-MM-DD)');
      }

      if (actualStartDate.isAfter(actualEndDate)) {
        throw new Error('Start Date cannot be after End Date');
      }

      let daysOfWeek: number[] = [];
      if (scheduleType === 'PRIVATE_SESSION') {
        daysOfWeek =
          Array.isArray((block as any).days_of_week) && (block as any).days_of_week.length > 0
            ? (block as any).days_of_week
            : [0, 1, 2, 3, 4, 5, 6];
      } else {
        daysOfWeek = (block as any).days_of_week || [];
        if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) {
          throw new Error('Days of Week are required');
        }
      }

      const daySet = new Set(daysOfWeek);
      const cursor = actualStartDate.clone();
      while (cursor.isSameOrBefore(actualEndDate)) {
        if (daySet.has(cursor.day())) {
          dates.push(cursor.toDate());
        }
        cursor.add(1, 'day');
      }
    }

    if (dates.length === 0) {
      throw new Error('No dates match the selected Days of Week in the given range');
    }

    if (scheduleType === 'COURSE' && (block as any).course_id !== course_id) {
        throw new Error('Course ID does not match selected Course');
    }

    if (scheduleType === 'ROLE') {
      const roleId = (block as any).role_id;
      if (!roleId) {
        throw new Error('Role ID is required for Role Schedule');
      }

      const instructorRole = await prisma.business_unit_instructor_roles.findFirst({
        where: {
          id: roleId,
          business_unit_id,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });

      if (!instructorRole) {
        throw new Error('Instructor Role not found for the selected Business Unit and Role ID: ' + roleId);
      }
    }

    if (scheduleType === 'PRIVATE_SESSION' && !(block as any).customer_name) {
          throw new Error('Customer Name is required for Private Schedule');
    }

    const baseSchedule = schedulesToUpdate[0];
    if (!baseSchedule || timeSlotId === undefined || instructorId === undefined) {
      throw new Error('Schedule Block Data is Invalid for Block ID: ' + block_id);
    }

    const groupIdentifierKey =
      baseSchedule.group_identifier_key ?? `row-${baseSchedule.id}`;
    
    const scheduleIds = schedulesToUpdate.map(row => row.id);

    await prisma.$transaction([
      prisma.course_schedule.updateMany({
        where: {
          id: { in: scheduleIds },
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      }),
      prisma.course_schedule.createMany({
        data: dates.map(date => ({
          business_unit_id,
          instructor_id: instructorId,
          time_slot_id: timeSlotId,
          group_identifier_key: groupIdentifierKey,
          date,
          schedule_type: scheduleType,
          course_id: scheduleType === 'COURSE' ? (block as any).course_id : scheduleType === 'PRIVATE_SESSION' ? course_id : null,
          instructor_role_id: scheduleType === 'ROLE' ? (block as any).role_id : null,
          customer_name: scheduleType === 'PRIVATE_SESSION' ? (block as any).customer_name : null,
          customer_email: scheduleType === 'PRIVATE_SESSION' ? (block as any).email ?? null : null,
          customer_phone: scheduleType === 'PRIVATE_SESSION' ? (block as any).phone ?? null : null,
          is_paid: scheduleType === 'PRIVATE_SESSION' ? (block as any).paid ?? false : false,
          is_active: scheduleType === 'PRIVATE_SESSION' ? true : (block as any).is_active ?? true,
          is_deleted: false,
          schedule_Status: schedule_Status.SCHEDULED,
        })),
      }),
    ]);

    return { updated: dates.length };

  }

  async getAllBusinessUnits() {

    const businessUnits = await prisma.business_unit.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        has_course: true,
      },
      select: {
        id: true,
        name: true,
        interval: true,
        opening_hours: true,
        closing_hours: true,
        businessUnitInstructorRoles: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    });

    const transformedBusinessUnits = businessUnits.map((businessUnit) => {
      return {
        id: businessUnit.id,
        name: businessUnit.name,
        interval: businessUnit.interval,
        opening_hours: businessUnit.opening_hours ? moment(businessUnit.opening_hours).format('HH:mm') : null,
        closing_hours: businessUnit.closing_hours ? moment(businessUnit.closing_hours).format('HH:mm') : null,
        instructor_roles: businessUnit.businessUnitInstructorRoles,
      }
    });

    return transformedBusinessUnits;

  }

  async getEventBusinessUnits() {
    const businessUnits = await prisma.business_unit.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        has_event: true,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    });
    return businessUnits;
  }

  async getAllCourses(business_unit_id: number) {

    const courses = await prisma.product.findMany({
      where: {
        is_deleted: false,
        product_type: product_type.COURSE,
        status: product_status.PUBLISHED,
        business_unit_id: business_unit_id,
      },
      select: {
        id: true,
        name: true
      }
    });

    const transformedCourses = courses.map((course) => {
      return {
        id: course.id,
        name: course.name,
      }
    })
    return transformedCourses;

  }

  async getAllInstructors(business_unit_id: number, user: AuthenticatedRequest['user']) {
    const instructors = await prisma.users.findMany({
      where: {
        business_unit_id: business_unit_id,
        is_deleted: false,
        is_active: true,
        is_instructor: true,
        ...(user?.is_instructor ? { id: user.id } : {}),
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        shift_start_time: true,
        shift_end_time: true,
      },
      orderBy: {
        first_name: 'asc',
       
      },
    });

    const transformedInstructors = instructors.map((instructor) => {
      return {
        id: instructor.id,
        name: `${instructor.first_name} ${instructor.last_name}`,
        shift_start_time: instructor.shift_start_time ? moment(instructor.shift_start_time).format('HH:mm') : null,
        shift_end_time: instructor.shift_end_time ? moment(instructor.shift_end_time).format('HH:mm') : null,
      }
    });

    return transformedInstructors;

  }

  async getTimeSlots(business_unit_id: number) {

    const timeSlots = await prisma.time_slot_range.findMany({
      where: {
        timeSlotDistributionMappers: {
          some: {
            business_unit_id: business_unit_id,
          }
        },
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        start_time: true,
        end_time: true,
      }
    });

    const transformedTimeSlots = timeSlots.map((timeSlot) => {
      return {
        id: timeSlot.id,
        start_time: moment(timeSlot.start_time).format('HH:mm'),
        end_time: moment(timeSlot.end_time).format('HH:mm'),
      }
    }).sort((a, b) => a.start_time.localeCompare(b.start_time));

    return transformedTimeSlots;

  }

}
