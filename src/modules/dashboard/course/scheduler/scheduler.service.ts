import { prisma } from '@/config/prisma';
import { getAllSchedulesPayload, CreateSchedulesPayload } from './scheduler.types';
import { product_status, product_type } from '@prisma/client';
import moment from 'moment';

export class SchedulerService {
  async createSchedule(payload: CreateSchedulesPayload) {
    try {

    }
    catch (error) {
      console.error(error);
      throw new Error('Failed to create schedule');
    }
  }

  async getAllSchedules(payload: getAllSchedulesPayload) {
    const now = moment().startOf('day').toDate();
    try {
      const {
        business_unit_id,
        course_id, // product_id - pk of product table
      } = payload;

      const timeSlots = await prisma.product_time_slot.findMany({
        where: {
          product_id: course_id,
          product: {
            business_unit_id: business_unit_id,
          },
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
        }
      });

      const timeSlotIds = timeSlots.map(t => t.id);

      const instructors = await this.getAllInstructors(business_unit_id);
      const instructorIds = instructors.map(i => i.id);

      const schedules = await prisma.course_schedule.findMany({
        where: {
          business_unit_id: business_unit_id,
          instructor_id: {
            in: instructorIds,
          },
          course_time_slot_id: {
            in: timeSlotIds,
          },
          date: {
            gte: now,
          },
          is_deleted: false,
        },
      })

      return schedules;

    } catch (error) {
      console.error(error);
      throw new Error('Failed to get all schedules');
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
              start_time: t.time_slot_range.start_time,
              end_time: t.time_slot_range.end_time,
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
}
