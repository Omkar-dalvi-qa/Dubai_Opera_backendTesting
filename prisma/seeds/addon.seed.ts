import { prisma } from '../../src/config/prisma';

const addons = [
  {
    name: 'Limited Edition Gold Note',
    description: 'Exclusive limited edition gold commemorative note',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 99.99,
    sort_order: 1,
  },
  {
    name: 'VR Experience',
    description: 'Virtual reality experience add-on',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 45.0,
    sort_order: 2,
  },
  {
    name: 'Cafe',
    description: 'Access to on-site cafe with refreshments',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 25.0,
    sort_order: 3,
  },
  {
    name: 'Cafe + Retail',
    description: 'Combined cafe access and retail shopping experience',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 50.0,
    sort_order: 4,
  },
];

export async function seedAddons() {
  console.log('🎁 Seeding Addons...');
  const createdAddons: number[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  for (const addon of addons) {
    try {
      const existing = await prisma.addon.findFirst({
        where: {
          name: addon.name,
          is_deleted: false,
        },
      });

      let addonRecord;
      if (existing) {
        addonRecord = await prisma.addon.update({
          where: { id: existing.id },
          data: {
            description: addon.description,
            type: addon.type,
            is_required: addon.is_required,
            price: addon.price,
            sort_order: addon.sort_order,
            is_active: true,
          },
        });
        updatedCount++;
      } else {
        addonRecord = await prisma.addon.create({
          data: {
            name: addon.name,
            description: addon.description,
            type: addon.type,
            is_required: addon.is_required,
            price: addon.price,
            sort_order: addon.sort_order,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
      createdAddons.push(addonRecord.id);
    } catch (error) {
      console.error(`❌ Error seeding addon ${addon.name}:`, error);
    }
  }

  console.log(
    `✅ Addons seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
  return createdAddons;
}

if (require.main === module) {
  (async () => {
    try {
      await seedAddons();
      console.log('Addon seeding completed.');
    } catch (err) {
      console.error('Addon seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
