import { prisma } from '../../src/config/prisma';

export async function seedTimeSlots(business_unit_ids: number[]): Promise<void> {
  console.log('⏰ Seeding time slots...');

  if (business_unit_ids.length === 0) {
    throw new Error('Business units must be seeded first. Please run business unit seed.');
  }

  // Get locations and sub-locations for each business unit (required by schema)
  const businessUnitLocationMap = new Map<number, { location_id: number; sub_location_id: number }>();

  for (const business_unit_id of business_unit_ids) {
    // Get first location for this business unit
    const location = await prisma.location.findFirst({
      where: {
        business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (!location) {
      console.warn(
        `⚠️ No location found for business unit ${business_unit_id}. Skipping time slot mappers for this business unit.`,
      );
      continue;
    }

    // Get first sub-location for this location
    const subLocation = await prisma.sub_location.findFirst({
      where: {
        location_id: location.id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (!subLocation) {
      console.warn(
        `⚠️ No sub-location found for location ${location.id}. Skipping time slot mappers for this business unit.`,
      );
      continue;
    }

    businessUnitLocationMap.set(business_unit_id, {
      location_id: location.id,
      sub_location_id: subLocation.id,
    });
  }

  // Define time slot ranges (using a fixed reference date to normalize times)
  const referenceDate = new Date('2000-01-01T00:00:00.000Z');

  // Helper function to create a date with specific time (normalized to reference date)
  const createTimeSlotDate = (hours: number, minutes: number, seconds: number, ms: number = 0): Date => {
    const date = new Date(referenceDate);
    date.setHours(hours, minutes, seconds, ms);
    return date;
  };

  // Helper function to extract time string (HH:mm:ss) from a date
  const getTimeString = (date: Date): string => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    const ms = date.getMilliseconds().toString().padStart(3, '0');
    return `${hours}:${minutes}:${seconds}.${ms}`;
  };

  const timeSlotRanges = [
    {
      start_time: createTimeSlotDate(9, 0, 0, 0), // 9:00 AM
      end_time: createTimeSlotDate(12, 0, 0, 0), // 12:00 PM
    },
    {
      start_time: createTimeSlotDate(12, 0, 0, 0), // 12:00 PM
      end_time: createTimeSlotDate(17, 0, 0, 0), // 5:00 PM
    },
    {
      start_time: createTimeSlotDate(17, 0, 0, 0), // 5:00 PM
      end_time: createTimeSlotDate(21, 0, 0, 0), // 9:00 PM
    },
    {
      start_time: createTimeSlotDate(21, 0, 0, 0), // 9:00 PM
      end_time: createTimeSlotDate(23, 59, 59, 999), // 11:59 PM
    },
    {
      start_time: createTimeSlotDate(9, 0, 0, 0), // 9:00 AM
      end_time: createTimeSlotDate(23, 59, 59, 999), // 11:59 PM
    },
  ];

  // Get all existing time slot ranges to compare by time portion
  const existingTimeSlotRanges = await prisma.time_slot_range.findMany({
    where: {
      is_deleted: false,
    },
    select: {
      id: true,
      start_time: true,
      end_time: true,
    },
  });

  // Create a map of existing time slots by their time string (HH:mm:ss.mmm)
  const existingTimeSlotMap = new Map<string, typeof existingTimeSlotRanges[0]>();
  for (const tsr of existingTimeSlotRanges) {
    const timeKey = `${getTimeString(tsr.start_time)}-${getTimeString(tsr.end_time)}`;
    existingTimeSlotMap.set(timeKey, tsr);
  }

  let createdTimeSlotCount = 0;
  let updatedTimeSlotCount = 0;
  let createdMapperCount = 0;
  let updatedMapperCount = 0;

  for (const timeSlot of timeSlotRanges) {
    try {
      // Check if time slot range already exists by comparing time portion
      const timeKey = `${getTimeString(timeSlot.start_time)}-${getTimeString(timeSlot.end_time)}`;
      const existingTimeSlot = existingTimeSlotMap.get(timeKey);

      let timeSlotRange;
      if (existingTimeSlot) {
        // Reuse existing time slot range
        timeSlotRange = existingTimeSlot;
        updatedTimeSlotCount++;
      } else {
        // Create new time slot range with normalized date (using today's date)
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const newStartTime = new Date(today);
        newStartTime.setHours(
          timeSlot.start_time.getHours(),
          timeSlot.start_time.getMinutes(),
          timeSlot.start_time.getSeconds(),
          timeSlot.start_time.getMilliseconds(),
        );
        
        const newEndTime = new Date(today);
        newEndTime.setHours(
          timeSlot.end_time.getHours(),
          timeSlot.end_time.getMinutes(),
          timeSlot.end_time.getSeconds(),
          timeSlot.end_time.getMilliseconds(),
        );

        timeSlotRange = await prisma.time_slot_range.create({
          data: {
            start_time: newStartTime,
            end_time: newEndTime,
            is_active: true,
            is_deleted: false,
          },
        });
        createdTimeSlotCount++;
        
        // Add to map to avoid duplicates in same seed run
        existingTimeSlotMap.set(timeKey, timeSlotRange);
      }

      console.log(`  ✅ Time slot range: (${timeSlot.start_time.toTimeString()} - ${timeSlot.end_time.toTimeString()})`);

      // Create mappers for each business unit
      for (const business_unit_id of business_unit_ids) {
        const locationData = businessUnitLocationMap.get(business_unit_id);
        if (!locationData) {
          continue; // Skip if no location data available
        }

        try {
          // Check if mapper already exists
          const existingMapper = await prisma.time_slot_distribution_mapper.findFirst({
            where: {
              time_slot_range_id: timeSlotRange.id,
              business_unit_id,
              location_id: locationData.location_id,
              sub_location_id: locationData.sub_location_id,
              is_deleted: false,
            },
          });

          if (existingMapper) {
            updatedMapperCount++;
          } else {
            await prisma.time_slot_distribution_mapper.create({
              data: {
                time_slot_range_id: timeSlotRange.id,
                business_unit_id,
                location_id: locationData.location_id,
                sub_location_id: locationData.sub_location_id,
                is_active: true,
                is_deleted: false,
              },
            });
            createdMapperCount++;
          }
        } catch (error) {
          console.error(
            `❌ Error creating mapper for business unit ${business_unit_id} and time slot ${timeSlotRange.id}:`,
            error,
          );
        }
      }
    } catch (error) {
      console.error(`❌ Error seeding time slot:`, error);
    }
  }

  console.log(
    `✅ Time slots seeded successfully! (Time Slots - Created: ${createdTimeSlotCount}, Updated: ${updatedTimeSlotCount}; Mappers - Created: ${createdMapperCount}, Updated: ${updatedMapperCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      // Get business units
      const businessUnits = await prisma.business_unit.findMany({
        where: { is_deleted: false },
        select: { id: true },
      });

      if (businessUnits.length === 0) {
        throw new Error(
          'Required seed data (business units) not found. Please run business unit seed first.',
        );
      }

      const business_unit_ids = businessUnits.map((bu) => bu.id);
      await seedTimeSlots(business_unit_ids);
      console.log('Time slot seeding completed.');
    } catch (err) {
      console.error('Time slot seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

