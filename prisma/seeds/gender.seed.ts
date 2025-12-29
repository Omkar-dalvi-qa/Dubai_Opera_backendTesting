import { prisma } from '../../src/config/prisma';

const genders = [
  {
    name: 'Male',
    code: 'MALE',
    is_active: true,
  },
  {
    name: 'Female',
    code: 'FEMALE',
    is_active: true,
  },
];

export async function seedGenders(organization_id: number): Promise<void> {
  console.log('👤 Seeding Genders...');

  if (!organization_id) {
    throw new Error('Organization ID is required. Please run organization seed first.');
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const gender of genders) {
    try {
      // Check for existing gender without is_deleted filter to catch all records
      const existing = await prisma.genders.findFirst({
        where: {
          organization_id,
          name: gender.name,
        },
      });

      if (existing) {
        await prisma.genders.update({
          where: { id: existing.id },
          data: {
            code: gender.code,
            is_active: gender.is_active,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        await prisma.genders.create({
          data: {
            organization_id,
            name: gender.name,
            code: gender.code,
            is_active: gender.is_active,
            is_deleted: false,
          },
        });
        createdCount++;
      }
    } catch (error) {
      console.error(`❌ Error seeding gender ${gender.name}:`, error);
    }
  }

  console.log(
    `✅ Genders seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedGenders(organization.id);
      console.log('Gender seeding completed.');
    } catch (err) {
      console.error('Gender seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

