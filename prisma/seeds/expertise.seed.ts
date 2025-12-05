import { prisma } from '../../src/config/prisma';

function generateSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const expertises = [
  {
    name: 'Event Management',
    description: 'Expertise in planning and managing events',
    is_active: true,
  },
  {
    name: 'Customer Service',
    description: 'Expertise in customer service and support',
    is_active: true,
  },
  {
    name: 'Sales',
    description: 'Expertise in sales and business development',
    is_active: true,
  },
  {
    name: 'Marketing',
    description: 'Expertise in marketing and promotion',
    is_active: true,
  },
  {
    name: 'Operations',
    description: 'Expertise in operations management',
    is_active: true,
  },
  {
    name: 'Finance',
    description: 'Expertise in finance and accounting',
    is_active: true,
  },
  {
    name: 'IT Support',
    description: 'Expertise in IT support and technical assistance',
    is_active: true,
  },
  {
    name: 'Human Resources',
    description: 'Expertise in human resources management',
    is_active: true,
  },
];

export async function seedExpertises(): Promise<void> {
  console.log('🎯 Seeding Expertises...');

  let createdCount = 0;
  let updatedCount = 0;

  for (const expertise of expertises) {
    try {
      const slug = generateSlug(expertise.name);
      const existing = await prisma.expertise.findFirst({
        where: {
          slug,
          is_deleted: false,
        },
      });

      if (existing) {
        await prisma.expertise.update({
          where: { id: existing.id },
          data: {
            name: expertise.name,
            description: expertise.description,
            is_active: expertise.is_active,
          },
        });
        updatedCount++;
      } else {
        await prisma.expertise.create({
          data: {
            name: expertise.name,
            slug,
            description: expertise.description,
            is_active: expertise.is_active,
            is_deleted: false,
          },
        });
        createdCount++;
      }
    } catch (error) {
      console.error(`❌ Error seeding expertise ${expertise.name}:`, error);
    }
  }

  console.log(
    `✅ Expertises seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      await seedExpertises();
      console.log('Expertise seeding completed.');
    } catch (err) {
      console.error('Expertise seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

