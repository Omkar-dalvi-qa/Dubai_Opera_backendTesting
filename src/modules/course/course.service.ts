import { prisma } from "@/config/prisma";
import { course_type, product_status, product_type } from "@prisma/client";
import moment from "moment";

export class CourseService {
  async getCourses(businessUnitId: number) {
    const now = moment().toDate();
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
          },
          {
            course_type: course_type.FLEXIBLE,
            registration_end: { gte: now },
            total_days: { gt: 0 },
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
        skill_level:true,
        format:true,
        start_date: true,
        end_date: true,
        registration_start: true,
        registration_end: true,
        total_days: true,
        course_type: true,
        max_capacity: true,
        days_of_week:true,
      }
    })

  }
}
