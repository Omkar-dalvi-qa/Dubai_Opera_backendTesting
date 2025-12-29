import { prisma } from '../../src/config/prisma';

const employmentTypes = [
  {
    name: 'Full-Time',
    description: 'Full-time employment with standard working hours',
    is_active: true,
  },
  {
    name: 'Part-Time',
    description: 'Part-time employment with reduced or flexible working hours',
    is_active: true,
  },
  {
    name: 'Contract',
    description: 'Fixed-term employment based on a contractual agreement',
    is_active: true,
  },
  {
    name: 'Temporary',
    description: 'Short-term employment for a defined duration or project',
    is_active: true,
  },
  {
    name: 'Internship',
    description: 'Trainee-based employment focused on learning and skill development',
    is_active: true,
  },
  {
    name: 'Freelance',
    description: 'Independent, task-based engagement without long-term commitment',
    is_active: true,
  },
  {
    name: 'Consultant',
    description: 'Advisory or specialist role engaged for expertise over a specific period',
    is_active: true,
  },
];

export async function seedEmploymentTypes(organization_id: number): Promise<void> {
  console.log('👔 Seeding Employment Types...');

  if (!organization_id) {
    throw new Error('Organization ID is required. Please run organization seed first.');
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const employmentType of employmentTypes) {
    try {
      // Check for existing employment type without is_deleted filter to catch all records
      const existing = await prisma.employment_type.findFirst({
        where: {
          organization_id,
          name: employmentType.name,
        },
      });

      if (existing) {
        await prisma.employment_type.update({
          where: { id: existing.id },
          data: {
            description: employmentType.description,
            is_active: employmentType.is_active,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        await prisma.employment_type.create({
          data: {
            organization_id,
            name: employmentType.name,
          },
        });
      }
    } catch (error) {
      console.error(`❌ Error seeding employment type ${employmentType.name}:`, error);
    }
  }

  console.log(
    `✅ Employment Types seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedEmploymentTypes(organization.id);
      console.log('Employment Type seeding completed.');
    } catch (err) {
      console.error('Employment Type seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
