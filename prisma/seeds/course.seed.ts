import { prisma } from '../../src/config/prisma';
import { product_type, product_status } from '@prisma/client';

function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

const now = new Date();

const courses = [
  {
    status: 'PUBLISHED' as product_status,
    sku: 'ICE-RNK-CRS-001',
    name: 'Beginner Ice Skating',
    short_description: 'Learn the basics of ice skating',
    description: 'A complete introduction to ice skating. Covers balance, gliding, stopping, and safe falling. Suitable for first-time skaters.',
    skill_level: 'BEGINNER' as const,
    format: 'IN_PERSON' as const,
    course_type: 'FIXED' as const,
    max_capacity: 12,
    min_age: 6,
    max_age: 99,
    prerequisites: [],
    learning_objectives: ['Balance on ice', 'Glide forward', 'Stop safely', 'Fall and get up'],
    materials_included: ['Skates', 'Helmet'],
    materials_required: ['Warm gloves', 'Long socks'],
    is_featured: true,
    accessibility_notes: 'Wheelchair access to rink viewing area.',
    is_virtual: false,
    meeting_link: null as string | null,
    meeting_platform: null as string | null,
    instructor_notes: 'Begin with balance exercises off-ice.',
    participant_notes: 'Wear layers; rink is cold.',
    start_date: addDays(now, 14),
    end_date: addDays(now, 44),
    registration_start: now,
    registration_end: addDays(now, 13),
    total_days: 8,
    days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    modules: [
      { title: 'Introduction to Ice', description: 'Getting comfortable on the ice', module_number: 1, learning_objectives: ['Balance', 'Marching in place'] },
      { title: 'Gliding Basics', description: 'First steps in motion', module_number: 2, learning_objectives: ['Glide on two feet', 'Glide on one foot'] },
      { title: 'Stopping and Safety', description: 'Control and safety skills', module_number: 3, learning_objectives: ['Snowplow stop', 'Safe falling'] },
    ],
  },
  {
    status: 'PUBLISHED' as product_status,
    sku: 'ICE-RNK-CRS-003',
    name: 'Flexible Practice Sessions',
    short_description: 'Drop-in practice with instructor support',
    description: 'Open practice sessions. Book any available slot within your total days. Instructor on hand for tips.',
    skill_level: 'ALL' as const,
    format: 'IN_PERSON' as const,
    course_type: 'FLEXIBLE' as const,
    max_capacity: 15,
    min_age: null as number | null,
    max_age: null as number | null,
    prerequisites: [],
    learning_objectives: ['Practice at your own pace', 'Get instructor feedback'],
    materials_included: ['Skates'],
    materials_required: [],
    is_featured: false,
    accessibility_notes: null as string | null,
    is_virtual: false,
    meeting_link: null as string | null,
    meeting_platform: null as string | null,
    instructor_notes: null as string | null,
    participant_notes: 'Book slots in advance.',
    start_date: null as Date | null,
    end_date: null as Date | null,
    registration_start: now,
    registration_end: null as Date | null,
    total_days: 10,
    days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    modules: [
      { title: 'Orientation', description: 'How to use flexible booking', module_number: 1, learning_objectives: ['Book slots', 'Check in'] },
    ],
  },
];

export async function seedCourses(organization_id: number): Promise<void> {
  const businessUnit = await prisma.business_unit.findFirst({
    where: { code: 'ICE-RNK', organization_id, is_deleted: false },
    select: { id: true },
  });
  if (!businessUnit) return;

  const instructors = await prisma.users.findMany({
    where: { business_unit_id: businessUnit.id, is_instructor: true, is_deleted: false },
    select: { id: true },
  });
  if (instructors.length === 0) return;

  const priceCard = await prisma.price_card.findFirst({
    where: { name: 'Standard DIR - Single Entry', is_deleted: false },
    select: { id: true },
  });

  const baseData = (course: (typeof courses)[0]) => ({
    name: course.name,
    description: course.description,
    short_description: course.short_description,
    product_type: 'COURSE' as product_type,
    status: 'PUBLISHED' as product_status,
    base_price_card_id: priceCard?.id ?? null,
    business_unit_id: businessUnit.id,
    organization_id,
    skill_level: course.skill_level,
    format: course.format,
    course_type: course.course_type,
    max_capacity: course.max_capacity,
    min_age: course.min_age,
    max_age: course.max_age,
    prerequisites: course.prerequisites,
    learning_objectives: course.learning_objectives,
    materials_included: course.materials_included,
    materials_required: course.materials_required,
    is_featured: course.is_featured,
    accessibility_notes: course.accessibility_notes,
    is_virtual: course.is_virtual,
    meeting_link: course.meeting_link,
    meeting_platform: course.meeting_platform,
    instructor_notes: course.instructor_notes,
    participant_notes: course.participant_notes,
    start_date: course.start_date,
    end_date: course.end_date,
    registration_start: course.registration_start,
    registration_end: course.registration_end,
    total_days: course.total_days,
    days_of_week: course.days_of_week,
  });

  for (const course of courses) {
    const existing = await prisma.product.findFirst({
      where: { sku: course.sku },
    });

    const data = baseData(course);
    let productRecord;
    if (existing) {
      productRecord = await prisma.product.update({
        where: { id: existing.id },
        data: { ...data, is_deleted: false },
      });
    } else {
      productRecord = await prisma.product.create({
        data: { sku: course.sku, ...data },
      });
    }

    for (const instructor of instructors) {
      const existingLink = await prisma.course_instructor.findFirst({
        where: { product_id: productRecord.id, instructor_id: instructor.id, is_deleted: false },
      });
      if (!existingLink) {
        await prisma.course_instructor.create({
          data: {
            product_id: productRecord.id,
            instructor_id: instructor.id,
          },
        });
      }
    }

    for (const mod of course.modules) {
      const existingMod = await prisma.course_module.findFirst({
        where: { product_id: productRecord.id, module_number: mod.module_number, is_deleted: false },
      });
      if (!existingMod) {
        await prisma.course_module.create({
          data: {
            product_id: productRecord.id,
            title: mod.title,
            description: mod.description,
            module_number: mod.module_number,
            learning_objectives: mod.learning_objectives,
          },
        });
      }
    }
  }
}
