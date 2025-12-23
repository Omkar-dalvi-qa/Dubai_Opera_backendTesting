import { addon_type } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

const addons = [
  {
    name: 'Limited Edition Gold Note',
    description: 'Exclusive limited edition gold commemorative note',
    type: 'CHECKBOX',
    is_required: false,
    price: 129,
    sort_order: 0,
  },
  {
    name: 'Luxury Package',
    description: 'Habibi Come to Dubai Collection',
    type: 'CHECKBOX',
    is_required: false,
    price: 199,
    sort_order: 0,
  },
  {
    name: 'Premium Package',
    description: 'Burj Khalifa Pictorial Collection',
    type: 'CHECKBOX',
    is_required: false,
    price: 125,
    sort_order: 0,
  },
  {
    name: 'VR Experience',
    description:
      'Experience the thrill of climbing up and flying around Burj Khalifa with our Virtual Reality experiences.',
    type: 'CHECKBOX',
    is_required: false,
    price: 45,
    sort_order: 0,
  },
  {
    name: 'Gloves',
    description:
      'Due to the cool nature of the ice, we recommend a cosy pair of gloves to keep you warm.',
    type: 'CHECKBOX',
    is_required: false,
    price: 10,
    sort_order: 0,
  },
  {
    name: 'Snowman',
    description:
      'A skating aid is the perfect tool to give you something to hold onto, whilst heading for the centre of the ice.',
    type: 'CHECKBOX',
    is_required: false,
    price: 45,
    sort_order: 0,
  },
  {
    name: 'Seal',
    description:
      'This is great for our little skaters and toddlers. Children under 6 will sit on the seal,',
    type: 'CHECKBOX',
    is_required: false,
    price: 45,
    sort_order: 0,
  },
  {
    name: 'Classic Package',
    description: 'Iconic Collection – Travel Mug & Notebook',
    type: 'CHECKBOX',
    is_required: false,
    price: 79,
    sort_order: 0,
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
            type: addon.type as addon_type,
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
            type: addon.type as addon_type,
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
