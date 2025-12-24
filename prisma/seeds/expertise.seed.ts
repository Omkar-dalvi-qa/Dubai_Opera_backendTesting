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
    description:
      'Expertise in planning, configuring, and executing large-scale consumer and corporate events using the Nuvio platform',
    is_active: true,
  },
  {
    name: 'Venue & Space Management',
    description:
      'Managing venue layouts, zones, capacities, and space allocation for malls, arenas, and premium properties like Emaar venues',
    is_active: true,
  },
  {
    name: 'Ticketing & Access Control',
    description:
      'Configuring ticket types, pricing rules, QR access, and entry validation for seamless guest flow and security',
    is_active: true,
  },
  {
    name: 'POS Operations & Billing',
    description:
      'Hands-on expertise in using POS systems for on-ground ticket sales, add-ons, refunds, and real-time transaction handling during events',
    is_active: true,
  },
  {
    name: 'Vendor & Partner Coordination',
    description:
      'Managing external vendors, performers, security, and service partners within event workflows',
    is_active: true,
  },
  {
    name: 'Audience Engagement & Promotions',
    description:
      'Driving customer engagement through campaigns, offers, loyalty integration, and event-based promotions',
    is_active: true,
  },
  {
    name: 'Reporting & Event Analytics',
    description:
      'Analyzing attendance, revenue, footfall patterns, and post-event performance insights for stakeholders',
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
