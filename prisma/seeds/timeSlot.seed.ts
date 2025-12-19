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

  // Define time slot ranges (using today's date with different times)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Helper function to create a date with specific time
  const createTimeSlotDate = (hours: number, minutes: number, seconds: number, ms: number = 0): Date => {
    const date = new Date(today);
    date.setHours(hours, minutes, seconds, ms);
    return date;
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

  let createdTimeSlotCount = 0;
  let updatedTimeSlotCount = 0;
  let createdMapperCount = 0;
  let updatedMapperCount = 0;

  for (const timeSlot of timeSlotRanges) {
    try {
      // Check if time slot range already exists
      const existingTimeSlot = await prisma.time_slot_range.findFirst({
        where: {
          start_time: timeSlot.start_time,
          end_time: timeSlot.end_time,
          is_deleted: false,
        },
      });

      let timeSlotRange;
      if (existingTimeSlot) {
        timeSlotRange = existingTimeSlot;
        updatedTimeSlotCount++;
      } else {
        timeSlotRange = await prisma.time_slot_range.create({
          data: {
            start_time: timeSlot.start_time,
            end_time: timeSlot.end_time,
            is_active: true,
            is_deleted: false,
          },
        });
        createdTimeSlotCount++;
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

