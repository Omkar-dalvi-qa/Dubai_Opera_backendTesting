import { prisma } from '../../src/config/prisma';

/**
 * Seed denominations for United Arab Emirates (AED)
 * UAE Dirham denominations: 1000, 500, 200, 100, 50, 20, 10, 5, 1
 */
export async function seedDenominations(country_id: string): Promise<void> {
  console.log('💰 Seeding Denominations for UAE...');

  if (!country_id) {
    throw new Error('Country ID is required. Please provide the country ID.');
  }

  // Verify country exists
  const country = await prisma.country.findFirst({
    where: {
      id: country_id,
      is_deleted: false,
    },
  });

  if (!country) {
    throw new Error(`Country with ID ${country_id} not found.`);
  }

  // UAE Dirham denominations (in fils, where 1 AED = 100 fils)
  // Common denominations: 1000, 500, 200, 100, 50, 20, 10, 5, 1 AED
  // Stored as integer values (e.g., 1000 for 1000 AED)
  const denominations = [
    { value: 1000 }, // 1000 AED note
    { value: 500 },  // 500 AED note
    { value: 200 },  // 200 AED note
    { value: 100 },  // 100 AED note
    { value: 50 },   // 50 AED note
    { value: 20 },   // 20 AED note
    { value: 10 },   // 10 AED note
    { value: 5 },    // 5 AED note
    { value: 1 },    // 1 AED note
  ];

  let createdCount = 0;
  let updatedCount = 0;

  for (const denomination of denominations) {
    try {
      // Check if denomination already exists for this country
      const existing = await prisma.country_denomination.findFirst({
        where: {
          country_id,
          value: denomination.value,
          is_deleted: false,
        },
      });

      if (existing) {
        // Update existing denomination
        await prisma.country_denomination.update({
          where: { id: existing.id },
          data: {
            is_active: true,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        // Create new denomination
        await prisma.country_denomination.create({
          data: {
            country_id,
            value: denomination.value,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
    } catch (error) {
      console.error(`❌ Error seeding denomination ${denomination.value} AED:`, error);
    }
  }

  console.log(
    `✅ Denominations seeded successfully for ${country.name}! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      // Default to UAE country ID if not provided
      const uaeCountryId = 'dd17639c-e654-4a7b-98d6-e375696e41c2';
      
      // Verify country exists
      const country = await prisma.country.findFirst({
        where: {
          id: uaeCountryId,
          is_deleted: false,
        },
      });

      if (!country) {
        throw new Error(`Country with ID ${uaeCountryId} not found. Please run country seed first.`);
      }

      await seedDenominations(uaeCountryId);
      console.log('Denomination seeding completed.');
    } catch (err) {
      console.error('Denomination seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

