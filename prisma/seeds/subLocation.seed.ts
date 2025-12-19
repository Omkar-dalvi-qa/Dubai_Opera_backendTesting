import { CapacityType } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

export async function seedSubLocations(location_ids: number[]) {
  console.log('🏢 Seeding Sub-Locations...');

  const subLocations = [
    {
      location_index: 0,
      name: 'Screen 1',
      code: 'SCR-1',
      description: 'Main cinema auditorium - Screen 1',
      registration_number: 'REG-SUB-001',
      phone_primary: '971500000111',
      email_primary: 'info@screen1.com',
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      location_index: 3,
      name: 'Zabeel',
      code: 'ZABL-ENT',
      description: 'Zabeel Entrance',
      registration_number: 'REG-SUB-002',
      phone_primary: '971500000112',
      email_primary: 'info@zabeel.com',
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      location_index: 1,
      name: 'Ice Rink Main Arena',
      code: 'IR-MAIN',
      description: 'Ice Rink Main Arena',
      registration_number: 'REG-SUB-003',
      phone_primary: '971500000113',
      email_primary: 'info@ice-rink.com',
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      location_index: 2,
      name: 'Glass Slide',
      code: 'GS-SLIDE',
      description: 'Glass slide',
      registration_number: 'REG-SUB-004',
      phone_primary: '971500000114',
      email_primary: 'info@glass-slide.com',
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      location_index: 3,
      name: 'ATT Pillar',
      code: 'ATT-PLR',
      description: 'ATT Pillar',
      registration_number: 'REG-SUB-005',
      phone_primary: '971500000115',
      email_primary: 'info@attpillar.com',
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
  ];

  const subLocationIds: number[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  for (const subLoc of subLocations) {
    try {
      const location_id = location_ids[subLoc.location_index];

      if (!location_id) {
        console.error(`❌ Skipping sub-location ${subLoc.code}: Missing location`);
        continue;
      }

      const existing = await prisma.sub_location.findFirst({
        where: {
          location_id,
          code: subLoc.code,
          is_deleted: false,
        },
      });

      let subLocation;
      if (existing) {
        subLocation = await prisma.sub_location.update({
          where: { id: existing.id },
          data: {
            name: subLoc.name,
            description: subLoc.description,
            code: subLoc.code,
            registration_number: subLoc.registration_number,
            phone_primary: subLoc.phone_primary,
            email_primary: subLoc.email_primary,
            is_active: true,
            is_deleted: false,
            capacity_type: subLoc.capacity_type as CapacityType,
            cumulative_capacity: subLoc.cumulative_capacity,
          },
        });
        updatedCount++;
      } else {
        subLocation = await prisma.sub_location.create({
          data: {
            location_id,
            name: subLoc.name,
            description: subLoc.description,
            code: subLoc.code,
            registration_number: subLoc.registration_number,
            phone_primary: subLoc.phone_primary,
            email_primary: subLoc.email_primary,
            is_active: true,
            is_deleted: false,
            capacity_type: subLoc.capacity_type as CapacityType,
            cumulative_capacity: subLoc.cumulative_capacity,
          },
        });
        createdCount++;
      }
      subLocationIds.push(subLocation.id);
    } catch (error) {
      console.error(`❌ Error seeding sub-location ${subLoc.code}:`, error);
    }
  }

  console.log(
    `✅ Sub-Locations seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );

  return subLocationIds;
}

if (require.main === module) {
  (async () => {
    try {
      // Get locations
      const locations = await prisma.location.findMany({
        where: { is_deleted: false },
        select: { id: true },
      });

      if (locations.length === 0) {
        throw new Error(
          'Required seed data (locations) not found. Please run location seed first.',
        );
      }

      const location_ids = locations.map(loc => loc.id);
      await seedSubLocations(location_ids);
      console.log('Sub-Location seeding completed.');
    } catch (err) {
      console.error('Sub-Location seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
