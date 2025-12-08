import { prisma } from '../../src/config/prisma';

const employmentTypes = [
  {
    name: 'Full-Time',
    description: 'Full-time employment with standard working hours',
    is_active: true,
  },
  {
    name: 'Part-Time',
    description: 'Part-time employment with reduced working hours',
    is_active: true,
  },
  {
    name: 'Contract',
    description: 'Contract-based employment for a specific duration',
    is_active: true,
  },
  {
    name: 'Temporary',
    description: 'Temporary employment for short-term assignments',
    is_active: true,
  },
  {
    name: 'Intern',
    description: 'Internship position for learning and training',
    is_active: true,
  },
  {
    name: 'Freelance',
    description: 'Freelance or consultant-based employment',
    is_active: true,
  },
  {
    name: 'Seasonal',
    description: 'Seasonal employment for peak periods',
    is_active: true,
  },
];

export async function seedEmploymentTypes(organization_id: string): Promise<void> {
  console.log('👔 Seeding Employment Types...');

  if (!organization_id) {
    throw new Error('Organization ID is required. Please run organization seed first.');
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const employmentType of employmentTypes) {
    try {
      // Check for existing non-deleted employment type first
      const existingActive = await prisma.employment_type.findFirst({
        where: {
          organization_id,
          name: employmentType.name,
          is_deleted: false,
        },
      });

      if (existingActive) {
        // Update existing active record
        await prisma.employment_type.update({
          where: { id: existingActive.id },
          data: {
            description: employmentType.description,
            is_active: employmentType.is_active,
          },
        });
        updatedCount++;
      } else {
        // Check if there's a deleted record with the same name
        const existingDeleted = await prisma.employment_type.findFirst({
          where: {
            organization_id,
            name: employmentType.name,
            is_deleted: true,
          },
        });

        if (existingDeleted) {
          // Restore the deleted record
          await prisma.employment_type.update({
            where: { id: existingDeleted.id },
            data: {
              description: employmentType.description,
              is_active: employmentType.is_active,
              is_deleted: false,
            },
          });
          updatedCount++;
        } else {
          // Create new record
          await prisma.employment_type.create({
            data: {
              organization_id,
              name: employmentType.name,
              description: employmentType.description,
              is_active: employmentType.is_active,
              is_deleted: false,
            },
          });
          createdCount++;
        }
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
