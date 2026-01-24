import { prisma } from '@/config/prisma';
import { CreateSchedulesPayload, getAllSchedulesPayload } from './scheduler.types';
import { product_status, product_type } from '@prisma/client';
import moment from 'moment';

export class SchedulerService {
  async createSchedule(payload: CreateSchedulesPayload) {
    try {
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

      const startDate = moment(block.start_date, 'YYYY-MM-DD', true).startOf('day');
      const endDate = moment(block.end_date, 'YYYY-MM-DD', true).startOf('day');

      if (!startDate.isValid() || !endDate.isValid()) {
        throw new Error('start_date and end_date must be valid dates (YYYY-MM-DD)');
      }

      if (startDate.isAfter(endDate)) {
        throw new Error('start_date cannot be after end_date');
      }

      const scheduleType = block.type;

      let daysOfWeek: number[] = [];
      if (scheduleType === 'PRIVATE_SESSION') {
        daysOfWeek =
          Array.isArray((block as any).days_of_week) && (block as any).days_of_week.length > 0
            ? (block as any).days_of_week
            : [0, 1, 2, 3, 4, 5, 6];
      } else {
        daysOfWeek = (block as any).days_of_week || [];
        if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) {
          throw new Error('days_of_week is required');
        }
      }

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
        select: { id: true },
      });

      if (!course) {
        throw new Error('Course not found for the selected business unit');
      }

      if (scheduleType === 'COURSE' && (block as any).course_id !== course_id) {
        throw new Error('course_id does not match selected course');
      }

      const uniqueTimeSlotIds = Array.from(new Set(cells.map(cell => cell.time_slot_id)));
      const timeSlots = await prisma.product_time_slot.findMany({
        where: {
          id: { in: uniqueTimeSlotIds },
          product_id: course_id,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });

      if (timeSlots.length !== uniqueTimeSlotIds.length) {
        throw new Error('One or more time slots are invalid for the selected course');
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
        throw new Error('One or more instructors are invalid for the selected business unit');
      }

      if (scheduleType === 'ROLE') {
        const roleId = (block as any).role_id;
        if (!roleId) {
          throw new Error('role_id is required for ROLE schedules');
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
          throw new Error('Instructor role not found for the selected business unit');
        }
      }

      if (scheduleType === 'PRIVATE_SESSION' && !(block as any).customer_name) {
        throw new Error('customer_name is required for private sessions');
      }

      const daySet = new Set(daysOfWeek);
      const dates: Date[] = [];
      const cursor = startDate.clone();
      while (cursor.isSameOrBefore(endDate)) {
        if (daySet.has(cursor.day())) {
          dates.push(cursor.toDate());
        }
        cursor.add(1, 'day');
      }

      if (dates.length === 0) {
        throw new Error('No dates match the selected days_of_week in the given range');
      }

      const scheduleRows = cells.flatMap(cell => {
        const groupIdentifierKey = `${cell.time_slot_id}-${cell.instructor_id}-${crypto.randomUUID()}`;
        return dates.map(date => ({
          business_unit_id,
          instructor_id: cell.instructor_id,
          course_time_slot_id: cell.time_slot_id,
          group_identifier_key: groupIdentifierKey,
          date,
          schedule_type: scheduleType,
          course_id: scheduleType === 'COURSE' ? (block as any).course_id : null,
          instructor_role_id: scheduleType === 'ROLE' ? (block as any).role_id : null,
          customer_name: scheduleType === 'PRIVATE_SESSION' ? (block as any).customer_name : null,
          customer_email: scheduleType === 'PRIVATE_SESSION' ? (block as any).email ?? null : null,
          customer_phone: scheduleType === 'PRIVATE_SESSION' ? (block as any).phone ?? null : null,
          price: scheduleType === 'PRIVATE_SESSION' ? (block as any).price ?? null : null,
          is_paid: scheduleType === 'PRIVATE_SESSION' ? (block as any).paid ?? false : false,
          is_active: scheduleType === 'PRIVATE_SESSION' ? true : (block as any).is_active ?? true,
          is_deleted: false,
        }));
      });

      const result = await prisma.course_schedule.createMany({
        data: scheduleRows,
      });

      return { created: result.count };
    }
    catch (error) {
      console.error(error);
      throw new Error('Failed to create schedule');
    }
  }

  async getAllBusinessUnits() {
    try {
      const businessUnits = await prisma.business_unit.findMany({
        where: {
          is_deleted: false,
          is_active: true,
          has_course: true,
        },
        select: {
          id: true,
          name: true,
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
          instructor_roles: businessUnit.businessUnitInstructorRoles,
        }
      });

      return transformedBusinessUnits;
    } catch (error) {
      console.error(error);
      throw new Error('Failed to get all business units');
    }
  }

  async getAllCourses(business_unit_id: number) {
    try {
      const courses = await prisma.product.findMany({
        where: {
          is_deleted: false,
          product_type: product_type.COURSE,
          status: product_status.PUBLISHED,
          business_unit_id: business_unit_id,
        },
        select: {
          id: true,
          name: true,
          productTimeSlots: {
            select: {
              id: true,
              time_slot_range: {
                select: {
                  start_time: true,
                  end_time: true,
                }
              }
            }
          }
        }
      });

      const transformedCourses = courses.map((course) => {
        return {
          id: course.id,
          name: course.name,
          course_time_slots: course.productTimeSlots.map(t => {
            return {
              id: t.id,
              start_time: moment(t.time_slot_range.start_time).format('HH:mm'),
              end_time: moment(t.time_slot_range.end_time).format('HH:mm'),
            }
          }),
        }
      })
      return transformedCourses;
    } catch (error) {
      console.error(error);
      throw new Error('Failed to get all courses');
    }
  }

  async getAllInstructors(business_unit_id: number) {
    try {
      const instructors = await prisma.users.findMany({
        where: {
          business_unit_id: business_unit_id,
          is_deleted: false,
          is_active: true,
          is_instructor: true,
        },
        select: {
          id: true,
          first_name: true,
          last_name: true,
        }
      });

      const transformedInstructors = instructors.map((instructor) => {
        return {
          id: instructor.id,
          name: `${instructor.first_name} ${instructor.last_name}`,
        }
      });

      return transformedInstructors;
    }
    catch (error) {
      console.error(error);
      throw new Error('Failed to get all instructors');
    }
  }

  async getAllSchedules(payload: getAllSchedulesPayload) {
    try {
      const { business_unit_id, course_id } = payload;

      if (!business_unit_id || !course_id) {
        throw new Error('business_unit_id and course_id are required');
      }

      const schedules = await prisma.course_schedule.findMany({
        where: {
          business_unit_id,
          is_deleted: false,
          course_time_slot: {
            product_id: course_id,
          },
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
        const cellKey = `${schedule.course_time_slot_id}-${schedule.instructor_id}`;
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
            time_slot_id: schedule.course_time_slot_id,
            instructor_id: schedule.instructor_id,
            dates: [] as Date[],
            course_id: schedule.course?.id ?? null,
            course_name: schedule.course?.name ?? null,
            role_id: schedule.instructor_role?.id ?? null,
            role_name: schedule.instructor_role?.name ?? null,
            customer_name: schedule.customer_name ?? null,
            email: schedule.customer_email ?? null,
            phone: schedule.customer_phone ?? null,
            price: schedule.price ?? null,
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
            price: group.price,
            paid: group.paid,
          };
        });
      }

      return {
        business_unit_id,
        course_id,
        cell_data,
      };
    } catch (error) {
      console.error(error);
      throw new Error('Failed to get schedules');
    }
  }
}
