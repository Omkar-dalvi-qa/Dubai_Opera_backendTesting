import { prisma } from '../../src/config/prisma';
import { product_type, product_status, course_type } from '@prisma/client';
import { slugify } from '../../src/utils/commonFunctions';

function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

function generateDatesForDays(startDate: Date, endDate: Date, daysOfWeek: string[]): Date[] {
  const dates: Date[] = [];
  const dayMap: { [key: string]: number } = {
    MON: 1,
    TUE: 2,
    WED: 3,
    THU: 4,
    FRI: 5,
    SAT: 6,
    SUN: 0,
  };

  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  while (current <= end) {
    const dayOfWeek = current.getDay();
    const dayName = Object.keys(dayMap).find(key => dayMap[key] === dayOfWeek);
    if (dayName && daysOfWeek.includes(dayName)) {
      dates.push(new Date(current));
    }
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

const now = new Date();
const startDate = addDays(now, 7); // Start 1 week from now
const endDate = addDays(now, 91); // 12 weeks (3 months)

const courses = [
  {
    // Adult Academy - Weekly Course
    sku: 'ADULT-ACADEMY-WEEKLY-001',
    name: 'Adult Academy',
    short_description: 'Professional adult training program with weekly sessions',
    description:
      'Comprehensive adult training program designed for skill development. Weekly sessions with experienced instructors covering fundamentals and advanced techniques.',
    status: 'PUBLISHED' as product_status,
    course_type: 'FIXED' as course_type,
    business_unit_code: 'ICE-RNK',
    max_capacity: 15,
    min_age: 18,
    max_age: 99,
    start_date: startDate,
    end_date: endDate,
    registration_start: now,
    registration_end: addDays(now, 6),
    total_days: 12,
    days_of_week: ['MON', 'WED', 'FRI'],
    skill_level: 'INTERMEDIATE' as const,
    format: 'IN_PERSON' as const,
    prerequisites: [],
    learning_objectives: [
      'Master fundamental techniques',
      'Build advanced skills',
      'Improve performance',
    ],
    materials_included: ['Training equipment', 'Course materials'],
    materials_required: ['Comfortable attire', 'Water bottle'],
    is_featured: true,
    accessibility_notes: 'Fully accessible venue with wheelchair access.',
    is_virtual: false,
    meeting_link: null,
    meeting_platform: null,
    instructor_notes: 'Focus on progressive skill building.',
    participant_notes: 'Regular attendance recommended for best results.',
    pricing: [
      {
        pricing_type: 'WEEKLY',
        days_per_week: 1,
        price_card_name: 'Standard DIR - Single Entry',
      },
      {
        pricing_type: 'WEEKLY',
        days_per_week: 2,
        price_card_name: 'Standard DIR - Single Entry',
      },
      {
        pricing_type: 'WEEKLY',
        days_per_week: 3,
        price_card_name: 'Standard DIR - Single Entry',
      },
    ],
    sessions: [
      {
        time_slot_name: '10:00-10:45',
        days_of_week: ['MON', 'WED', 'FRI'],
        attribute_name: 'Foundation 1',
      },
      {
        time_slot_name: '11:00-11:45',
        days_of_week: ['MON', 'WED', 'FRI'],
        attribute_name: 'Foundation 2',
      },
    ],
  },
  {
    // Fixed Dates Course
    sku: 'FIXED-DATES-COURSE-001',
    name: 'Intensive Training Program',
    short_description: 'Fixed schedule intensive training with specific dates',
    description:
      'Structured intensive training program with predetermined dates. Perfect for participants who prefer a fixed schedule and want to complete the program within a specific timeframe.',
    status: 'PUBLISHED' as product_status,
    course_type: 'FIXED' as course_type,
    business_unit_code: 'ICE-RNK',
    max_capacity: 12,
    min_age: 16,
    max_age: 65,
    start_date: addDays(now, 14),
    end_date: addDays(now, 45),
    registration_start: now,
    registration_end: addDays(now, 13),
    total_days: 10,
    days_of_week: ['TUE', 'THU', 'SAT'],
    skill_level: 'ADVANCED' as const,
    format: 'IN_PERSON' as const,
    prerequisites: ['Basic knowledge required'],
    learning_objectives: [
      'Advanced technique mastery',
      'Performance optimization',
      'Competition preparation',
    ],
    materials_included: ['All training equipment', 'Course workbook'],
    materials_required: ['Professional gear', 'Notebook'],
    is_featured: false,
    accessibility_notes: 'Wheelchair accessible with assistance available.',
    is_virtual: false,
    meeting_link: null,
    meeting_platform: null,
    instructor_notes: 'Intensive program requires commitment.',
    participant_notes: 'All sessions are mandatory for completion.',
    pricing: [],
    sessions: [
      {
        time_slot_name: '14:00-15:00',
        days_of_week: ['TUE', 'THU', 'SAT'],
        attribute_name: 'Foundation 1',
        specific_dates: generateDatesForDays(addDays(now, 14), addDays(now, 45), [
          'TUE',
          'THU',
          'SAT',
        ]).slice(0, 10),
      },
    ],
  },
  {
    // Session Based Course
    sku: 'SESSION-BASED-COURSE-001',
    name: 'Flexible Session Training',
    short_description: 'Pay per session with flexible scheduling',
    description:
      'Flexible training program where you pay per session. Choose your preferred days and number of sessions. Perfect for those who want to learn at their own pace.',
    status: 'PUBLISHED' as product_status,
    course_type: 'FIXED' as course_type,
    business_unit_code: 'ICE-RNK',
    max_capacity: 20,
    min_age: 14,
    max_age: 99,
    start_date: startDate,
    end_date: endDate,
    registration_start: now,
    registration_end: null,
    total_days: null,
    days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    skill_level: 'ALL' as const,
    format: 'IN_PERSON' as const,
    prerequisites: [],
    learning_objectives: ['Learn at your own pace', 'Flexible scheduling', 'Customized learning'],
    materials_included: ['Basic equipment'],
    materials_required: ['Personal gear'],
    is_featured: false,
    accessibility_notes: 'Fully accessible.',
    is_virtual: false,
    meeting_link: null,
    meeting_platform: null,
    instructor_notes: 'Sessions can be booked based on availability.',
    participant_notes: 'Book sessions in advance to secure your spot.',
    pricing: [
      {
        pricing_type: 'SESSION_BASED',
        days_per_week: null,
        session_count: 1, // Price per session
        price_card_name: 'Standard DIR - Single Entry',
      },
    ],
    sessions: [
      {
        time_slot_name: '09:00-09:45',
        days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
        attribute_name: 'Foundation 1',
      },
      {
        time_slot_name: '10:00-10:45',
        days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
        attribute_name: 'Foundation 2',
      },
      {
        time_slot_name: '15:00-15:45',
        days_of_week: ['SAT'],
        attribute_name: 'Foundation 3',
      },
    ],
  },
];

export async function seedCourses(organization_id: number): Promise<void> {
  console.log('🌱 Starting course seed...\n');

  let createdCount = 0;
  let updatedCount = 0;

  for (const course of courses) {
    try {
      // Find business unit
      const businessUnit = await prisma.business_unit.findFirst({
        where: { code: course.business_unit_code, organization_id, is_deleted: false },
        select: { id: true },
      });

      if (!businessUnit) {
        console.error(
          `❌ Business unit "${course.business_unit_code}" not found. Skipping course "${course.name}".`,
        );
        continue;
      }

      // Find instructors
      const instructors = await prisma.users.findMany({
        where: {
          business_unit_id: businessUnit.id,
          is_instructor: true,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
        take: 2, // Use up to 2 instructors
      });

      if (instructors.length === 0) {
        console.warn(
          `⚠️  No instructors found for business unit "${course.business_unit_code}". Skipping course "${course.name}".`,
        );
        continue;
      }

      // Find or create product
      const existing = await prisma.product.findFirst({
        where: { sku: course.sku, organization_id, is_deleted: false },
      });

      const baseData = {
        name: course.name,
        description: course.description,
        short_description: course.short_description,
        product_type: 'COURSE' as product_type,
        status: course.status,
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
        is_tax_inclusive: true,
        base_price_card_id: null, // Will be set from pricing
      };

      let productRecord;
      if (existing) {
        productRecord = await prisma.product.update({
          where: { id: existing.id },
          data: { ...baseData, is_deleted: false },
        });
        updatedCount++;
        console.log(`  ✅ Updated course: ${course.name}`);
      } else {
        const tempSku = `${course.business_unit_code}-TEMP-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const slug = slugify(course.name);
        productRecord = await prisma.product.create({
          data: { sku: tempSku, slug, ...baseData },
        });
        const finalSku = `${course.business_unit_code}-${productRecord.id.toString().padStart(6, '0')}`;
        productRecord = await prisma.product.update({
          where: { id: productRecord.id },
          data: { sku: finalSku },
        });
        createdCount++;
        console.log(`  ✅ Created course: ${course.name} (${productRecord.sku})`);
      }

      // Link instructors (upsert)
      for (const instructor of instructors) {
        const existingLink = await prisma.course_instructor.findFirst({
          where: {
            product_id: productRecord.id,
            instructor_id: instructor.id,
          },
        });
        if (existingLink) {
          // Update if exists (even if deleted, restore it)
          await prisma.course_instructor.update({
            where: { id: existingLink.id },
            data: {
              is_active: true,
              is_deleted: false,
            },
          });
        } else {
          await prisma.course_instructor.create({
            data: {
              product_id: productRecord.id,
              instructor_id: instructor.id,
              is_active: true,
              is_deleted: false,
            },
          });
        }
      }

      // Create course pricing
      for (const pricing of course.pricing) {
        const priceCard = await prisma.price_card.findFirst({
          where: { name: pricing.price_card_name, is_deleted: false },
          select: { id: true },
        });

        if (!priceCard) {
          console.warn(
            `⚠️  Price card "${pricing.price_card_name}" not found. Skipping pricing for course "${course.name}".`,
          );
          continue;
        }

        const pricingData: any = {
          product_id: productRecord.id,
          price_card_id: priceCard.id,
          is_active: true,
          is_deleted: false,
        };

        if (pricing.pricing_type === 'SESSION_BASED') {
          pricingData.pricing_type = 'SESSION_BASED';
          pricingData.days_per_week = null;
          pricingData.session_count =
            'session_count' in pricing && pricing.session_count ? pricing.session_count : 1;
        } else if (pricing.pricing_type === 'WEEKLY') {
          pricingData.pricing_type = 'WEEKLY';
          pricingData.days_per_week = pricing.days_per_week;
          pricingData.session_count = null;
        } else {
          // DATE_BASED (no pricing_type)
          pricingData.pricing_type = null;
          pricingData.days_per_week = null;
          pricingData.session_count = null;
        }

        // Use unique constraint for upsert: product_id, days_per_week, session_count, is_deleted
        const uniqueWhere = {
          product_id: productRecord.id,
          days_per_week: pricingData.days_per_week,
          session_count: pricingData.session_count,
          is_deleted: false,
        };

        const existingPricing = await prisma.course_pricing.findFirst({
          where: uniqueWhere,
        });

        if (existingPricing) {
          await prisma.course_pricing.update({
            where: { id: existingPricing.id },
            data: pricingData,
          });
        } else {
          await prisma.course_pricing.create({
            data: pricingData,
          });
        }
      }

      // Create course sessions
      for (const session of course.sessions) {
        // Find time slot through distribution mapper
        const timeSlotMapper = await prisma.time_slot_distribution_mapper.findFirst({
          where: {
            business_unit_id: businessUnit.id,
            is_deleted: false,
            is_active: true,
          },
          select: {
            time_slot_range_id: true,
            time_slot_range: {
              select: { id: true, start_time: true, end_time: true },
            },
          },
        });

        const timeSlot = timeSlotMapper?.time_slot_range;

        if (!timeSlot) {
          console.warn(
            `⚠️  No time slot found for business unit "${course.business_unit_code}". Skipping session.`,
          );
          continue;
        }

        // Find attribute (Course Sessions)
        let attributeId: number | null = null;
        if (session.attribute_name) {
          const attribute = await prisma.attribute.findFirst({
            where: { name: 'Course Sessions', is_deleted: false },
            select: { id: true },
          });

          if (attribute) {
            const attributeValue = await prisma.attribute_value.findFirst({
              where: {
                attribute_id: attribute.id,
                value: session.attribute_name,
              },
              select: { id: true },
            });
            attributeId = attributeValue?.id || null;
          }
        }

        // Generate session dates
        let sessionDates: Date[] = [];
        if ('specific_dates' in session && session.specific_dates) {
          sessionDates = session.specific_dates;
        } else if (course.start_date && course.end_date) {
          sessionDates = generateDatesForDays(
            course.start_date,
            course.end_date,
            session.days_of_week,
          );
        }

        // Create or update course session
        const sessionData: any = {
          product_id: productRecord.id,
          time_slot_id: timeSlot.id,
          attribute_id: attributeId,
          instructor_id: instructors[0]?.id || null,
          session_dates: sessionDates,
          days_of_week: session.days_of_week,
          excluded_dates: [],
          is_active: true,
          is_deleted: false,
        };

        // Find existing session by product, time slot, and attribute
        const existingSession = await prisma.course_session.findFirst({
          where: {
            product_id: productRecord.id,
            time_slot_id: timeSlot.id,
            attribute_id: attributeId,
            is_deleted: false,
          },
        });

        if (existingSession) {
          await prisma.course_session.update({
            where: { id: existingSession.id },
            data: sessionData,
          });
          console.log(`  ✅ Updated course session for ${course.name}`);
        } else {
          await prisma.course_session.create({
            data: sessionData,
          });
          console.log(`  ✅ Created course session for ${course.name}`);
        }
      }

      console.log(
        `  ✅ Course "${course.name}" seeded successfully with ${course.sessions.length} session(s) and ${course.pricing.length} pricing entry/entries\n`,
      );
    } catch (error) {
      console.error(`❌ Error seeding course ${course.name}:`, error);
    }
  }

  console.log(`\n✅ Course seed completed! Created: ${createdCount}, Updated: ${updatedCount}\n`);
}
