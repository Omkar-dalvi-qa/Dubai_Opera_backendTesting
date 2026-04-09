import { prisma } from '../../src/config/prisma';

export async function seedTimeSlots(organization_id: number): Promise<void> {
  console.log('⏰ Seeding time slots...');

  // Get business units, locations, and sub-locations for the organization
  const businessUnits = await prisma.business_unit.findMany({
    where: {
      organization_id,
      is_deleted: false,
      is_active: true,
    },
    select: { id: true, name: true },
  });

  const locations = await prisma.location.findMany({
    where: {
      business_unit: {
        organization_id,
        is_deleted: false,
        is_active: true,
      },
      is_deleted: false,
      is_active: true,
    },
    select: { id: true, name: true, business_unit_id: true },
  });

  const subLocations = await prisma.sub_location.findMany({
    where: {
      location: {
        business_unit: {
          organization_id,
          is_deleted: false,
          is_active: true,
        },
        is_deleted: false,
        is_active: true,
      },
      is_deleted: false,
      is_active: true,
    },
    select: { id: true, name: true, location_id: true },
  });

  if (businessUnits.length === 0 || locations.length === 0 || subLocations.length === 0) {
    console.warn(
      '⚠️  No business units, locations, or sub-locations found. Skipping time slot distribution mappers.',
    );
  }

  // Create maps for quick lookup by name
  const businessUnitMap = new Map(businessUnits.map(bu => [bu.name, bu.id]));
  const locationMap = new Map(locations.map(loc => [loc.name, loc.id]));
  const subLocationMap = new Map(subLocations.map(sl => [sl.name, sl.id]));

  // Define time slot ranges (using a fixed reference date to normalize times)
  const referenceDate = new Date('2000-01-01T00:00:00.000Z');

  // Helper function to create a date with specific time (normalized to reference date)
  const createTimeSlotDate = (
    hours: number,
    minutes: number,
    seconds: number,
    ms: number = 0,
  ): Date => {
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
    // {
    //   start_time: createTimeSlotDate(11, 45, 0, 0), // 11:45 AM
    //   end_time: createTimeSlotDate(12, 30, 0, 0), // 12:30 PM
    //   distribution: [
    //     {
    //       business_unit: 'Dubai Ice Rink',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(10, 0, 0, 0), // 10:00 AM
    //   end_time: createTimeSlotDate(10, 45, 0, 0), // 10:45 AM
    //   distribution: [
    //     {
    //       business_unit: 'Dubai Ice Rink',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(15, 0, 0, 0), // 3:00 PM
    //   end_time: createTimeSlotDate(16, 0, 0, 0), // 4:00 PM
    //   distribution: [
    //     {
    //       business_unit: 'Dubai Ice Rink',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(13, 0, 0, 0), // 1:00 PM
    //   end_time: createTimeSlotDate(14, 0, 0, 0), // 2:00 PM
    //   distribution: [
    //     {
    //       business_unit: 'Dubai Ice Rink',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(11, 0, 0, 0), // 11:00 AM
    //   end_time: createTimeSlotDate(12, 0, 0, 0), // 12:00 PM
    //   distribution: [
    //     {
    //       business_unit: 'Dubai Ice Rink',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(9, 0, 0, 0), // 9:00 AM
    //   end_time: createTimeSlotDate(10, 0, 0, 0), // 10:00 AM
    //   distribution: [
    //     {
    //       business_unit: 'Dubai Ice Rink',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(12, 0, 0, 0), // 12:00 PM
    //   end_time: createTimeSlotDate(17, 0, 0, 0), // 5:00 PM
    //   distribution: [
    //     {
    //       business_unit: 'SkyViews Attraction',
    //       location: null,
    //       sub_location: null,
    //     },
    //     {
    //       business_unit: 'At The Top',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(9, 0, 0, 0), // 9:00 AM
    //   end_time: createTimeSlotDate(12, 0, 0, 0), // 12:00 PM
    //   distribution: [
    //     {
    //       business_unit: 'SkyViews Attraction',
    //       location: null,
    //       sub_location: null,
    //     },
    //     {
    //       business_unit: 'At The Top',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(17, 0, 0, 0), // 5:00 PM
    //   end_time: createTimeSlotDate(21, 0, 0, 0), // 9:00 PM
    //   distribution: [
    //     {
    //       business_unit: 'SkyViews Attraction',
    //       location: null,
    //       sub_location: null,
    //     },
    //     {
    //       business_unit: 'At The Top',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    // {
    //   start_time: createTimeSlotDate(21, 0, 0, 0), // 9:00 PM
    //   end_time: createTimeSlotDate(23, 59, 59, 999), // 11:59 PM
    //   distribution: [
    //     {
    //       business_unit: 'SkyViews Attraction',
    //       location: null,
    //       sub_location: null,
    //     },
    //     {
    //       business_unit: 'At The Top',
    //       location: null,
    //       sub_location: null,
    //     },
    //   ],
    // },
    {
      start_time: createTimeSlotDate(14, 0, 0, 0),
      end_time: createTimeSlotDate(17, 0, 0, 0),
      distribution: [
        {
          business_unit: 'Dubai Opera',
          location: null,
          sub_location: null,
        },
      ],
    },
    {
      start_time: createTimeSlotDate(19, 0, 0, 0),
      end_time: createTimeSlotDate(22, 0, 0, 0),
      distribution: [
        {
          business_unit: 'Dubai Opera',
          location: null,
          sub_location: null,
        },
      ],
    },
    {
      start_time: createTimeSlotDate(11, 0, 0, 0),
      end_time: createTimeSlotDate(14, 0, 0, 0),
      distribution: [
        {
          business_unit: 'Dubai Opera',
          location: null,
          sub_location: null,
        },
      ],
    },
    {
      start_time: createTimeSlotDate(17, 0, 0, 0),
      end_time: createTimeSlotDate(19, 0, 0, 0),
      distribution: [
        {
          business_unit: 'Dubai Opera',
          location: null,
          sub_location: null,
        },
      ],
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
  const existingTimeSlotMap = new Map<string, (typeof existingTimeSlotRanges)[0]>();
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

      console.log(
        `  ✅ Time slot range: (${timeSlot.start_time.toTimeString()} - ${timeSlot.end_time.toTimeString()})`,
      );

      // Create mappers for each distribution entry
      const mapperCounts = await seedTimeSlotMappers(
        timeSlotRange.id,
        timeSlot.distribution,
        businessUnitMap,
        locationMap,
        subLocationMap,
      );
      createdMapperCount += mapperCounts.created;
      updatedMapperCount += mapperCounts.updated;
    } catch (error) {
      console.error(`❌ Error seeding time slot:`, error);
    }
  }

  console.log(
    `✅ Time slots seeded successfully! (Time Slots - Created: ${createdTimeSlotCount}, Updated: ${updatedTimeSlotCount}; Mappers - Created: ${createdMapperCount}, Updated: ${updatedMapperCount})`,
  );
}

async function seedTimeSlotMappers(
  timeSlotRangeId: number,
  distribution: Array<{
    business_unit: string;
    location: string | null;
    sub_location: string | null;
  }>,
  businessUnitMap: Map<string, number>,
  locationMap: Map<string, number>,
  subLocationMap: Map<string, number>,
): Promise<{ created: number; updated: number }> {
  let createdCount = 0;
  let updatedCount = 0;

  for (const dist of distribution) {
    try {
      // Find business unit ID by name
      const businessUnitId = businessUnitMap.get(dist.business_unit);
      if (!businessUnitId) {
        console.warn(
          `⚠️  Business unit "${dist.business_unit}" not found. Skipping time slot mapper.`,
        );
        continue;
      }

      // Find location ID by name (optional)
      let locationId: number | null = null;
      if (dist.location) {
        const foundLocationId = locationMap.get(dist.location);
        if (!foundLocationId) {
          console.warn(
            `⚠️  Location "${dist.location}" not found. Skipping time slot mapper for business unit "${dist.business_unit}".`,
          );
          continue;
        }
        locationId = foundLocationId;
      }

      // Find sub-location ID by name (optional)
      let subLocationId: number | null = null;
      if (dist.sub_location) {
        const foundSubLocationId = subLocationMap.get(dist.sub_location);
        if (!foundSubLocationId) {
          console.warn(
            `⚠️  Sub-location "${dist.sub_location}" not found. Skipping time slot mapper for business unit "${dist.business_unit}", location "${dist.location || 'null'}".`,
          );
          continue;
        }
        subLocationId = foundSubLocationId;
      }

      // Check if mapper already exists
      const existingMapper = await prisma.time_slot_distribution_mapper.findFirst({
        where: {
          time_slot_range_id: timeSlotRangeId,
          business_unit_id: businessUnitId,
          location_id: locationId,
          sub_location_id: subLocationId,
          is_deleted: false,
        },
      });

      if (existingMapper) {
        updatedCount++;
      } else {
        await prisma.time_slot_distribution_mapper.create({
          data: {
            time_slot_range_id: timeSlotRangeId,
            business_unit_id: businessUnitId,
            location_id: locationId,
            sub_location_id: subLocationId,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
    } catch (error) {
      console.error(
        `❌ Error seeding time slot mapper for business unit "${dist.business_unit}", location "${dist.location || 'null'}", sub-location "${dist.sub_location || 'null'}":`,
        error,
      );
    }
  }

  return { created: createdCount, updated: updatedCount };
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedTimeSlots(organization.id);
      console.log('Time slot seeding completed.');
    } catch (err) {
      console.error('Time slot seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
