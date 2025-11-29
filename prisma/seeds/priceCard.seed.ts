import { prisma } from '../../src/config/prisma';

const priceCards = [
  {
    name: 'Standard Pricing',
    description: 'Standard pricing card for regular events',
    color: '#3498db',
  },
  {
    name: 'Premium Pricing',
    description: 'Premium pricing card for VIP events',
    color: '#f39c12',
  },
  {
    name: 'Early Bird',
    description: 'Early bird pricing for advance bookings',
    color: '#2ecc71',
  },
  {
    name: 'Peak Hours',
    description: 'Peak hours pricing for high-demand time slots',
    color: '#e74c3c',
  },
  {
    name: 'Off-Peak',
    description: 'Off-peak pricing for low-demand periods',
    color: '#95a5a6',
  },
  {
    name: 'Weekend Special',
    description: 'Special weekend pricing',
    color: '#9b59b6',
  },
  {
    name: 'Group Discount',
    description: 'Group discount pricing for bulk bookings',
    color: '#1abc9c',
  },
  {
    name: 'Student Pricing',
    description: 'Student discount pricing',
    color: '#34495e',
  },
  {
    name: 'Senior Citizen',
    description: 'Senior citizen discount pricing',
    color: '#16a085',
  },
  {
    name: 'Corporate',
    description: 'Corporate pricing for business clients',
    color: '#c0392b',
  },
];

export async function seedPriceCards(organization_id: string) {
  console.log('💳 Seeding Price Cards...');
  const createdPriceCards: string[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  // Get ticket classes and types for the organization
  const ticketClasses = await prisma.ticket_class.findMany({
    where: {
      organization_id,
      is_deleted: false,
      is_active: true,
    },
  });

  const ticketTypes = await prisma.ticket_type.findMany({
    where: {
      organization_id,
      is_deleted: false,
      is_active: true,
    },
  });

  if (ticketClasses.length === 0 || ticketTypes.length === 0) {
    console.warn('⚠️  No ticket classes or types found. Skipping price card class and ticket type mappings.');
  }

  // Base prices for different ticket types (in USD)
  const basePrices: Record<string, Record<string, number>> = {
    Adult: { Platinum: 150, Gold: 100, Silver: 75, Bronze: 50 },
    Child: { Platinum: 100, Gold: 70, Silver: 50, Bronze: 35 },
    Senior: { Platinum: 120, Gold: 85, Silver: 60, Bronze: 40 },
    Infant: { Platinum: 0, Gold: 0, Silver: 0, Bronze: 0 },
    Student: { Platinum: 90, Gold: 65, Silver: 45, Bronze: 30 },
  };

  // Price multipliers for different price cards
  const priceMultipliers: Record<string, number> = {
    'Standard Pricing': 1.0,
    'Premium Pricing': 1.5,
    'Early Bird': 0.8,
    'Peak Hours': 1.3,
    'Off-Peak': 0.7,
    'Weekend Special': 1.2,
    'Group Discount': 0.85,
    'Student Pricing': 0.9,
    'Senior Citizen': 0.85,
    'Corporate': 0.9,
  };

  for (const priceCard of priceCards) {
    try {
      const existing = await prisma.price_card.findFirst({
        where: {
          name: priceCard.name,
          is_deleted: false,
        },
      });

      let card;
      if (existing) {
        card = await prisma.price_card.update({
          where: { id: existing.id },
          data: {
            description: priceCard.description,
            color: priceCard.color,
            is_active: true,
          },
        });
        updatedCount++;
      } else {
        card = await prisma.price_card.create({
          data: {
            name: priceCard.name,
            description: priceCard.description,
            color: priceCard.color,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
      createdPriceCards.push(card.id);

      // Create price_card_class entries for each ticket class
      if (ticketClasses.length > 0) {
        for (const ticketClass of ticketClasses) {
          const existingPriceCardClass = await prisma.price_card_class.findFirst({
            where: {
              price_card_id: card.id,
              ticket_class_id: ticketClass.id,
            },
          });

          let priceCardClass;
          if (!existingPriceCardClass) {
            priceCardClass = await prisma.price_card_class.create({
              data: {
                price_card_id: card.id,
                ticket_class_id: ticketClass.id,
              },
            });

            // Create price_card_ticket_types for each ticket type
            if (ticketTypes.length > 0) {
              for (const ticketType of ticketTypes) {
                const basePriceMap = basePrices[ticketType.name] || {};
                const basePrice = basePriceMap[ticketClass.name] || 50;
                const multiplier = priceMultipliers[priceCard.name] || 1.0;
                const finalPrice = Math.round(basePrice * multiplier * 100) / 100; // Round to 2 decimals

                const existingPriceCardTicketType = await prisma.price_card_ticket_types.findFirst({
                  where: {
                    price_card_class_id: priceCardClass.id,
                    ticket_type_id: ticketType.id,
                  },
                });

                if (!existingPriceCardTicketType) {
                  await prisma.price_card_ticket_types.create({
                    data: {
                      price_card_class_id: priceCardClass.id,
                      ticket_type_id: ticketType.id,
                      price: finalPrice,
                    },
                  });
                }
              }
            }
          }
        }
      }
    } catch (error) {
      console.error(`❌ Error seeding price card ${priceCard.name}:`, error);
    }
  }

  console.log(
    `✅ Price Cards seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
  return createdPriceCards;
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedPriceCards(organization.id);
      console.log('Price Card seeding completed.');
    } catch (err) {
      console.error('Price Card seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

