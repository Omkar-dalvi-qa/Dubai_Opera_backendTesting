import { prisma } from '../../src/config/prisma';

export async function seedSubLocations(location_ids: string[]) {
  console.log('🏢 Seeding Sub-Locations...');

  const subLocations = [
    {
      location_index: 0,
      name: 'Hall A',
      code: 'SUB-HALL-A-001',
      description: 'Main hall section A',
      registration_number: 'REG-SUB-001',
      phone_primary: '+1-555-0101-001',
      email_primary: 'halla@example.com',
    },
    {
      location_index: 0,
      name: 'Hall B',
      code: 'SUB-HALL-B-001',
      description: 'Main hall section B',
      registration_number: 'REG-SUB-002',
      phone_primary: '+1-555-0101-002',
      email_primary: 'hallb@example.com',
    },
    {
      location_index: 0,
      name: 'VIP Lounge',
      code: 'SUB-VIP-001',
      description: 'VIP exclusive area',
      registration_number: 'REG-SUB-003',
      phone_primary: '+1-555-0101-003',
      email_primary: 'viplounge@example.com',
    },
    {
      location_index: 1,
      name: 'Conference Room 1',
      code: 'SUB-CONF-001',
      description: 'First conference room',
      registration_number: 'REG-SUB-004',
      phone_primary: '+1-555-0102-001',
      email_primary: 'conf1@example.com',
    },
    {
      location_index: 1,
      name: 'Conference Room 2',
      code: 'SUB-CONF-002',
      description: 'Second conference room',
      registration_number: 'REG-SUB-005',
      phone_primary: '+1-555-0102-002',
      email_primary: 'conf2@example.com',
    },
    {
      location_index: 2,
      name: 'Outdoor Stage',
      code: 'SUB-STAGE-001',
      description: 'Outdoor performance stage',
      registration_number: 'REG-SUB-006',
      phone_primary: '+1-555-0201-001',
      email_primary: 'stage@example.com',
    },
    {
      location_index: 2,
      name: 'Indoor Theater',
      code: 'SUB-THEATER-001',
      description: 'Indoor theater space',
      registration_number: 'REG-SUB-007',
      phone_primary: '+1-555-0201-002',
      email_primary: 'theater@example.com',
    },
    {
      location_index: 3,
      name: 'Beach Pavilion',
      code: 'SUB-PAVILION-001',
      description: 'Beachfront pavilion area',
      registration_number: 'REG-SUB-008',
      phone_primary: '+1-555-0202-001',
      email_primary: 'pavilion@example.com',
    },
    {
      location_index: 3,
      name: 'Beach Bar',
      code: 'SUB-BAR-001',
      description: 'Beachside bar area',
      registration_number: 'REG-SUB-009',
      phone_primary: '+1-555-0202-002',
      email_primary: 'beachbar@example.com',
    },
  ];

  const subLocationIds: string[] = [];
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

      const location_ids = locations.map((loc) => loc.id);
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

