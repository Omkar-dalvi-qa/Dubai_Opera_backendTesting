// import { PrismaClient } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

const genderSeed = [
  {
    name: 'Male',
    code: 'M',
    is_active: true,
  },
  {
    name: 'Female',
    code: 'F',
    is_active: true,
  },
  {
    name: 'Other',
    code: 'O',
    is_active: true,
  },
  {
    name: 'Prefer not to say',
    code: 'N',
    is_active: true,
  },
];

async function seedGenders() {
  console.log('🌱 Seeding genders...');

  for (const gender of genderSeed) {
    try {
      // Check if gender already exists
      const existingGender = await prisma.genders.findFirst({
        where: {
          name: gender.name,
          is_deleted: false,
        },
      });

      if (existingGender) {
        console.log(`   ⚠️  Gender "${gender.name}" already exists, skipping`);
        continue;
      }

      // Create the gender
      const createdGender = await prisma.genders.create({
        data: {
          name: gender.name,
          code: gender.code,
          is_active: gender.is_active,
          is_deleted: false,
        },
      });

      console.log(`   ✅ Created gender: ${createdGender.name} (${createdGender.id})`);
    } catch (error) {
      console.error(`   ❌ Error creating gender "${gender.name}":`, error);
    }
  }

  console.log('✅ Genders seeded successfully.');
}

export { seedGenders };

if (require.main === module) {
  seedGenders()
    .then(() => console.log('Gender seeding completed.'))
    .catch(err => {
      console.error('❌ Gender seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}


