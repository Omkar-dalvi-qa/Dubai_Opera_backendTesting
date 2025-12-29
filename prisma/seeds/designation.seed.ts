import { prisma } from '../../src/config/prisma';

const designations = [
  {
    name: 'Manager',
    description: 'Management position with supervisory responsibilities',
    is_active: true,
  },
  {
    name: 'Intern',
    description: 'Entry-level role focused on learning, training, and supporting team operations',
    is_active: true,
  },
  {
    name: 'Shift Supervisor',
    description:
      'Responsible for supervising staff during assigned shifts and ensuring smooth operations',
    is_active: true,
  },
  {
    name: 'POS User',
    description:
      'Handles point-of-sale operations including billing, payments, and customer transactions',
    is_active: true,
  },
  {
    name: 'Finance Head',
    description: 'Oversees financial planning, budgeting, reporting, and compliance',
    is_active: true,
  },
  {
    name: 'Finance Team',
    description: 'Manages day-to-day financial operations, accounting, and reconciliations',
    is_active: true,
  },
  {
    name: 'IT',
    description:
      'Responsible for system administration, technical support, and infrastructure management',
    is_active: true,
  },
  {
    name: 'Intern',
    description: 'Temporary trainee role assisting teams while gaining practical experience',
    is_active: true,
  },
  {
    name: 'Operations',
    description:
      'Responsible for day-to-day IT infrastructure, system monitoring, incident management, and operational support',
    is_active: true,
  },
];

export async function seedDesignations(organization_id: number): Promise<void> {
  console.log('💼 Seeding Designations...');

  if (!organization_id) {
    throw new Error('Organization ID is required. Please run organization seed first.');
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const designation of designations) {
    try {
      // Check for existing designation without is_deleted filter to catch all records
      const existing = await prisma.designation.findFirst({
        where: {
          organization_id,
          name: designation.name,
        },
      });

      if (existing) {
        await prisma.designation.update({
          where: { id: existing.id },
          data: {
            description: designation.description,
            is_active: designation.is_active,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        await prisma.designation.create({
          data: {
            organization_id,
            name: designation.name,
            description: designation.description,
            is_active: designation.is_active,
            is_deleted: false,
          },
        });
        createdCount++;
      }
    } catch (error) {
      console.error(`❌ Error seeding designation ${designation.name}:`, error);
    }
  }

  console.log(
    `✅ Designations seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedDesignations(organization.id);
      console.log('Designation seeding completed.');
    } catch (err) {
      console.error('Designation seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
