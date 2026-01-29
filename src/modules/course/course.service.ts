import { prisma } from "@/config/prisma";
import { course_type, product_status, product_type } from "@prisma/client";
import moment from "moment";

export class CourseService {
  async getCourses(businessUnitId: number) {
    const now = moment().toDate();
    const daysOfWeek = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const courses = await prisma.product.findMany({
      where: {
        business_unit_id: businessUnitId,
        product_type: product_type.COURSE,
        is_deleted: false,
        status: product_status.PUBLISHED,
        OR: [
          {
            course_type: course_type.FIXED,
            registration_end: { gte: now },
            registration_start: { lte: now },
            start_date: { gte: now },
            end_date: { lte: now },
            days_of_week: { hasSome: daysOfWeek },
          },
          {
            course_type: course_type.FLEXIBLE,
            registration_end: { gte: now },
            total_days: { gt: 0 },
            days_of_week: { hasSome: daysOfWeek },
          }
        ]
      },
      orderBy: {
        registration_end: 'asc',
      },
      select: {
        id: true,
        name: true,
        description: true,
        short_description: true,
        thumbnail_url: true,
        skill_level: true,
        format: true,
        start_date: true,
        end_date: true,
        registration_start: true,
        registration_end: true,
        total_days: true,
        course_type: true,
        max_capacity: true,
        days_of_week: true,
        base_price_card: {
          where: {
            is_deleted: false,
            is_active: true,
            business_unit_id: businessUnitId,
          },
          select: {
            priceCardClasses: {
              select: {
                priceCardTicketTypes: {
                  select: {
                    price: true,
                  }
                }
              }
            }
          }
        },
        productTimeSlots: {
          select: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              }
            }
          }
        }
      }
    })

    const transformedCourses = courses.map((course) => {
      return {
        ...course,
        price: course.base_price_card?.priceCardClasses[0]?.priceCardTicketTypes[0]?.price,
        time_slots: course.productTimeSlots.map((slot) => {
          return {
            id: slot.time_slot_range?.id,
            start_time: slot.time_slot_range?.start_time,
            end_time: slot.time_slot_range?.end_time,
          }
        }),
      }
    }).filter((course) => course.price !== null);

    return transformedCourses;
  }

  async getCourseById(courseId: number) {
    const now = moment().toDate();
    const daysOfWeek = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const course = await prisma.product.findFirst({
      where: {
        id: courseId,
        product_type: product_type.COURSE,
        is_deleted: false,
        status: product_status.PUBLISHED,
        OR: [
          {
            course_type: course_type.FIXED,
            registration_end: { gte: now },
            registration_start: { lte: now },
            start_date: { gte: now },
            end_date: { lte: now },
            days_of_week: { hasSome: daysOfWeek },
          },
          {
            course_type: course_type.FLEXIBLE,
            registration_end: { gte: now },
            total_days: { gt: 0 },
            days_of_week: { hasSome: daysOfWeek },
          }
        ]
      },
      orderBy: {
        registration_end: 'asc',
      },
      select: {
        id: true,
        name: true,
        description: true,
        short_description: true,
        thumbnail_url: true,
        skill_level: true,
        format: true,
        start_date: true,
        end_date: true,
        registration_start: true,
        registration_end: true,
        total_days: true,
        course_type: true,
        max_capacity: true,
        days_of_week: true,
        meeting_platform: true,
        prerequisites: true,
        learning_objectives: true,
        materials_included: true,
        materials_required: true,
        accessibility_notes: true,
        participant_notes: true,
        base_price_card: {
          select: {
            priceCardClasses: {
              select: {
                priceCardTicketTypes: {
                  select: {
                    price: true,
                  }
                }
              }
            }
          }
        },
        productTimeSlots: {
          select: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              }
            }
          }
        },
        courseModules: {
          select: {
            title: true,
            description: true,
            content: true,
            module_number: true,
            learning_objectives: true,
            resources: true,
            sort_order: true,
            is_active: true
          }
        },
        courseInstructors: {
          select: {
            instructor: {
              select: {
                id: true,
                first_name: true,
                last_name: true,
              }
            }
          }
        }
      }
    })

    if (!course) {
      throw new Error('Course not found');
    }

    const transformedCourse = {
      ...course,
      price: course?.base_price_card?.priceCardClasses[0]?.priceCardTicketTypes[0]?.price,
      time_slots: course?.productTimeSlots.map((slot) => {
        return {
          id: slot.time_slot_range?.id,
          start_time: slot.time_slot_range?.start_time,
          end_time: slot.time_slot_range?.end_time,
        }
      }),
      modules: course?.courseModules.map((module) => {
        return {
          title: module.title,
          description: module.description,
          content: module.content,
          module_number: module.module_number,
          learning_objectives: module.learning_objectives,
          resources: module.resources,
          sort_order: module.sort_order,
          is_active: module.is_active,
        }
      }),
      instructors: course?.courseInstructors.map((instructor) => {
        return {
          id: instructor.instructor.id,
          name: instructor.instructor.first_name + ' ' + instructor.instructor.last_name,
        }
      }),
    }

    return transformedCourse;
  }
}
