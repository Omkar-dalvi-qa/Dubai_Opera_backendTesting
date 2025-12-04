import { prisma } from '../../src/config/prisma';

const addons = [
  // CHECKBOX addons - Common for all venues
  {
    name: 'Parking Pass',
    description: 'Reserved parking space near the venue',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 15.0,
    sort_order: 1,
  },
  {
    name: 'Cancellation Protection',
    description: 'Protect your booking with cancellation insurance',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 9.99,
    sort_order: 2,
  },
  {
    name: 'Fast Track Access',
    description: 'Skip the queue with fast track entry',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 19.99,
    sort_order: 3,
  },
  {
    name: 'Photo Package',
    description: 'Professional photos taken at the venue',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 29.99,
    sort_order: 4,
  },
  {
    name: 'Audio Guide',
    description: 'Audio guide device for self-guided tour',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 12.0,
    sort_order: 5,
  },

  // CHECKBOX addons - Ice Rink specific
  {
    name: 'Skate Rental',
    description: 'Ice skate rental for skating session',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 25.0,
    sort_order: 9,
  },
  {
    name: 'Locker Rental',
    description: 'Secure locker for personal belongings',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 5.0,
    sort_order: 10,
  },
  {
    name: 'Skating Aid',
    description: 'Skating aid/penguin helper for beginners',
    type: 'CHECKBOX' as const,
    is_required: false,
    price: 15.0,
    sort_order: 11,
  },

  // RADIO addons - Cinema
  {
    name: 'Seating Preference',
    description: 'Choose your preferred seating area (Front, Middle, Back)',
    type: 'RADIO' as const,
    is_required: false,
    price: 0,
    sort_order: 20,
  },
  {
    name: 'Screen Type',
    description: 'Select screen type (Standard, IMAX, VIP)',
    type: 'RADIO' as const,
    is_required: false,
    price: 0,
    sort_order: 21,
  },
  {
    name: 'Beverage Package',
    description: 'Choose your beverage package (Small, Medium, Large)',
    type: 'RADIO' as const,
    is_required: false,
    price: 0,
    sort_order: 22,
  },

  // RADIO addons - Attractions
  {
    name: 'Time Slot',
    description: 'Select preferred visit time slot',
    type: 'RADIO' as const,
    is_required: false,
    price: 0,
    sort_order: 23,
  },
  {
    name: 'Experience Level',
    description: 'Choose experience level (Standard, Premium, VIP)',
    type: 'RADIO' as const,
    is_required: false,
    price: 0,
    sort_order: 24,
  },

  // DROPDOWN addons
  {
    name: 'Food & Beverage Package',
    description: 'Select food and beverage package',
    type: 'DROPDOWN' as const,
    is_required: false,
    price: 0,
    sort_order: 30,
  },
  {
    name: 'Merchandise',
    description: 'Choose from available venue merchandise',
    type: 'DROPDOWN' as const,
    is_required: false,
    price: 0,
    sort_order: 31,
  },
  {
    name: 'Photography Package',
    description: 'Select photography package type',
    type: 'DROPDOWN' as const,
    is_required: false,
    price: 0,
    sort_order: 32,
  },
  {
    name: 'Coaching Session',
    description: 'Select skating coaching session duration',
    type: 'DROPDOWN' as const,
    is_required: false,
    price: 0,
    sort_order: 33,
  },

  // TEXT addons
  {
    name: 'Accessibility Needs',
    description: 'Please describe any accessibility requirements',
    type: 'TEXT' as const,
    is_required: false,
    price: 0,
    sort_order: 40,
  },
  {
    name: 'Special Requests',
    description: 'Any special requests or notes for your booking',
    type: 'TEXT' as const,
    is_required: false,
    price: 0,
    sort_order: 41,
  },
  {
    name: 'Dietary Requirements',
    description: 'Please specify any dietary restrictions or allergies',
    type: 'TEXT' as const,
    is_required: false,
    price: 0,
    sort_order: 42,
  },

  // QUANTITY addons
  {
    name: 'Additional Tickets',
    description: 'Purchase additional tickets for companions',
    type: 'QUANTITY' as const,
    is_required: false,
    price: 0,
    sort_order: 50,
  },
  {
    name: 'VIP Upgrade',
    description: 'Upgrade to VIP experience',
    type: 'QUANTITY' as const,
    is_required: false,
    price: 49.99,
    sort_order: 51,
  },
  {
    name: 'Gift Vouchers',
    description: 'Purchase gift vouchers for future visits',
    type: 'QUANTITY' as const,
    is_required: false,
    price: 25.0,
    sort_order: 52,
  },
  {
    name: 'Souvenir Photos',
    description: 'Professional photos package',
    type: 'QUANTITY' as const,
    is_required: false,
    price: 19.99,
    sort_order: 53,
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
