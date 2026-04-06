import { CapacityType } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

export async function seedLocations(
  business_unit_ids: number[],
  country_id: number,
  city_ids: number[],
  timezone_id: number,
) {
  console.log('📍 Seeding Locations...');

  const locations = [
    {
      business_unit_index: 0,
      name: 'Dubai Mall Cinema',
      code: 'DMC-LOC',
      description: 'Primary location for events and activities',
      registration_number: 'REG-LOC-001',
      phone_primary: '971500000111',
      email_primary: 'info@reelcinemas.com',
      city_index: 0,
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      business_unit_index: 1,
      name: 'Dubai Mall Ice Rink',
      code: 'DMR-LOC',
      description: 'Secondary event hall',
      registration_number: 'REG-LOC-002',
      phone_primary: '971500000112',
      email_primary: 'info@dubaiicerink.com',
      city_index: 0,
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      business_unit_index: 2,
      name: 'SkyViews Tower',
      code: 'SCY-TWR',
      description: 'West coast primary location',
      registration_number: 'REG-LOC-003',
      phone_primary: '971500000113',
      email_primary: 'info@skyviewsattraction.com',
      city_index: 0,
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      business_unit_index: 2,
      name: 'The Dubai Mall - Lower Ground floor',
      code: 'TDM-LG',
      description: 'Beachfront event location',
      registration_number: 'REG-LOC-004',
      phone_primary: '971500000114',
      email_primary: 'info@attburjk.com', 
      city_index: 0,
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
    {
      business_unit_index: 3,
      name: 'Dubai Opera - Main Auditorium',
      code: 'DXB-OPERA-MAIN-AUD',
      description: 'Dubai Opera main auditorium',
      registration_number: 'REG-LOC-006',
      phone_primary: '971500000115',
      email_primary: 'info@dubaiopera.com',
      city_index: 0,
      capacity_type: 'FIXED',
      cumulative_capacity: 500,
    },
    {
      business_unit_index: 3,
      name: 'Dubai Opera - Studio Theatre',
      code: 'DXB-OPERA-STUDIO-THEATRE',
      description: 'Dubai Opera studio theatre',
      registration_number: 'REG-LOC-007',
      phone_primary: '971500000115',
      email_primary: 'info@dubaiopera.com',
      city_index: 0,
      capacity_type: 'FIXED',
      cumulative_capacity: 100,
    },
  ];

  const locationIds: number[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  const taxType = await prisma.tax_type.findFirst({
    where: { code: 'TAX-VAT-STD', is_deleted: false },
    select: { id: true },
  });

  if (!taxType) {
    throw new Error('Required tax type not found. Please run tax type seed first.');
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

      const { business_unit_index, city_index, ...locationData } = loc;

      let location;
      if (existing) {
        location = await prisma.location.update({
          where: { id: existing.id },
          data: {
            ...locationData,
            country_id,
            city_id,
            timezone_id,
            is_active: true,
            is_deleted: false,
            capacity_type: locationData.capacity_type as CapacityType,
            cumulative_capacity: locationData.cumulative_capacity ?? 0,
          },
          select: { id: true },
        });
        updatedCount++;
      } else {
        location = await prisma.location.create({
          data: {
            business_unit_id,
            ...locationData,
            country_id,
            city_id,
            timezone_id,
            is_active: true,
            is_deleted: false,
            capacity_type: locationData.capacity_type as CapacityType,
            cumulative_capacity: locationData.cumulative_capacity ?? 0,
            },
          select: { id: true },
        });
        createdCount++;
      }
      const existingTax = await prisma.location_tax_type.findFirst({
        where: {
          location_id: location.id,
          tax_type_id: taxType.id,
          is_deleted: false,
        },
        select: { id: true },
      });
      if (!existingTax) {
        await prisma.location_tax_type.create({
          data: {
            location_id: location.id,
            tax_type_id: taxType.id,
            is_active: true,
            is_deleted: false,
          },
          select: { id: true },
        });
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

      const timezone = await prisma.timezone.findFirst({
        where: { name: 'UTC', is_deleted: false },
        select: { id: true },
      });

      if (!timezone) {
        throw new Error('Required timezone not found. Please run timezone seed first.');
      }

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

      const business_unit_ids = businessUnits.map(bu => bu.id);
      await seedLocations(
        business_unit_ids,
        usaCountry.id,
        [newYorkCity.id, losAngelesCity.id],
        timezone.id,
      );
      console.log('Location seeding completed.');
    } catch (err) {
      console.error('Location seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
