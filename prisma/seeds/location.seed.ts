import { prisma } from '../../src/config/prisma';

export async function seedLocations(business_unit_ids: string[], country_id: string, city_ids: string[]) {
  console.log('📍 Seeding Locations...');

  const locations = [
    {
      business_unit_index: 0,
      name: 'Main Venue',
      code: 'LOC-MAIN-001',
      description: 'Primary location for events and activities',
      registration_number: 'REG-LOC-001',
      phone_primary: '+1-555-0101',
      email_primary: 'mainvenue@example.com',
      city_index: 0,
    },
    {
      business_unit_index: 0,
      name: 'Secondary Hall',
      code: 'LOC-SEC-001',
      description: 'Secondary event hall',
      registration_number: 'REG-LOC-002',
      phone_primary: '+1-555-0102',
      email_primary: 'secondaryhall@example.com',
      city_index: 0,
    },
    {
      business_unit_index: 1,
      name: 'West Coast Venue',
      code: 'LOC-WEST-001',
      description: 'West coast primary location',
      registration_number: 'REG-LOC-003',
      phone_primary: '+1-555-0201',
      email_primary: 'westcoast@example.com',
      city_index: 1,
    },
    {
      business_unit_index: 1,
      name: 'Beachfront Location',
      code: 'LOC-BEACH-001',
      description: 'Beachfront event location',
      registration_number: 'REG-LOC-004',
      phone_primary: '+1-555-0202',
      email_primary: 'beachfront@example.com',
      city_index: 1,
    },
  ];

  const locationIds: string[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  // Get timezone (using UTC as default)
  const timezone = await prisma.timezone.findFirst({
    where: { name: 'UTC', is_deleted: false },
    select: { id: true },
  });

  if (!timezone) {
    throw new Error('Required timezone not found. Please run timezone seed first.');
  }

  for (const loc of locations) {
    try {
      const business_unit_id = business_unit_ids[loc.business_unit_index];
      const city_id = city_ids[loc.city_index];

      if (!business_unit_id || !city_id) {
        console.error(`❌ Skipping location ${loc.code}: Missing business unit or city`);
        continue;
      }

      const existing = await prisma.location.findFirst({
        where: {
          business_unit_id,
          code: loc.code,
          is_deleted: false,
        },
      });

      let location;
      if (existing) {
        location = await prisma.location.update({
          where: { id: existing.id },
          data: {
            name: loc.name,
            description: loc.description,
            code: loc.code,
            registration_number: loc.registration_number,
            phone_primary: loc.phone_primary,
            email_primary: loc.email_primary,
            country_id,
            city_id,
            timezone_id: timezone.id,
            is_active: true,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        location = await prisma.location.create({
          data: {
            business_unit_id,
            name: loc.name,
            description: loc.description,
            code: loc.code,
            registration_number: loc.registration_number,
            phone_primary: loc.phone_primary,
            email_primary: loc.email_primary,
            country_id,
            city_id,
            timezone_id: timezone.id,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
      locationIds.push(location.id);
    } catch (error) {
      console.error(`❌ Error seeding location ${loc.code}:`, error);
    }
  }

  console.log(
    `✅ Locations seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );

  return locationIds;
}

if (require.main === module) {
  (async () => {
    try {
      // Get USA country and cities
      const usaCountry = await prisma.country.findFirst({
        where: { code: 'USA', is_deleted: false },
      });

      const newYorkCity = await prisma.city.findFirst({
        where: {
          name: 'New York',
          country_id: usaCountry?.id,
          is_deleted: false,
        },
      });

      const losAngelesCity = await prisma.city.findFirst({
        where: {
          name: 'Los Angeles',
          country_id: usaCountry?.id,
          is_deleted: false,
        },
      });

      // Get business units
      const businessUnits = await prisma.business_unit.findMany({
        where: { is_deleted: false },
        select: { id: true },
      });

      if (!usaCountry || !newYorkCity || !losAngelesCity || businessUnits.length === 0) {
        throw new Error(
          'Required seed data (USA country, cities, or business units) not found. Please run organization and business unit seeds first.',
        );
      }

      const business_unit_ids = businessUnits.map((bu) => bu.id);
      await seedLocations(business_unit_ids, usaCountry.id, [newYorkCity.id, losAngelesCity.id]);
      console.log('Location seeding completed.');
    } catch (err) {
      console.error('Location seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

