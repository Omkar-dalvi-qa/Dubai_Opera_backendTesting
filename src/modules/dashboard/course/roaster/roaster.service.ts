import { prisma } from '@/config/prisma';
import { schedule_type } from '@prisma/client';
import moment from 'moment';
import { CellData } from './roaster.types';

export class RoasterService {
  async getRoasterData(
    businessUnitId: number,
    instructorIds: number[],
  ): Promise<CellData[]> {
    if (!businessUnitId) {
      throw new Error('business_unit_id is required');
    }

    // If no instructors provided, fetch all instructors for the business unit
    let finalInstructorIds = instructorIds;
    if (!instructorIds || instructorIds.length === 0) {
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

      // If no instructors found, return empty array
      if (finalInstructorIds.length === 0) {
        return [];
      }
    }

    // Get today's date at start of day
    const today = moment().startOf('day').toDate();

    // Build where clause
    const whereClause: any = {
      business_unit_id: businessUnitId,
      instructor_id: { in: finalInstructorIds },
      is_deleted: false,
      date: {
        gte: today,
      },
      OR: [
        // For COURSE type, only include booked schedules
        {
          schedule_type: schedule_type.COURSE,
          is_booked: true,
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
      include: {
        instructor: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
          },
        },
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
        { time_slot_id: 'asc' },
      ],
    });

    // Transform to CellData format
    const cellData: CellData[] = schedules.map((schedule) => {
      return {
        date: moment(schedule.date).format('YYYY-MM-DD'),
        timeSlotId: schedule.time_slot_id,
        instructor: {
          id: schedule.instructor.id,
          name: `${schedule.instructor.first_name} ${schedule.instructor.last_name}`,
        },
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
            price: schedule.price ? Number(schedule.price) : 0,
            is_paid: schedule.is_paid || false,
          }
          : null,
        is_booked: schedule.is_booked || false,
      };
    });

    return cellData;
  }
}
