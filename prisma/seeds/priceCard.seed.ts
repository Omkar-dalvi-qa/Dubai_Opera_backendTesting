import { prisma } from '../../src/config/prisma';

const priceCards = [
  // {
  //   name: 'Web - ATT',
  //   description: 'Standard weekday pricing for Monday to Thursday',
  //   bu_code: 'ATT-BURJK',
  //   color: '#3498db',
  //   classes: [
  //     {
  //       name: 'Silver',
  //       ticket_types: [
  //         {
  //           name: 'General',
  //           price: 79,
  //         },
  //         {
  //           name: 'Senior Citizen',
  //           price: 59,
  //         },
  //       ],
  //     },
  //     {
  //       name: 'Platinum',
  //       ticket_types: [
  //         {
  //           name: 'General',
  //           price: 99,
  //         },
  //         {
  //           name: 'Senior Citizen',
  //           price: 79,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'Kiosk - ATT',
  //   description: 'Weekend pricing for Friday and Saturday',
  //   bu_code: 'ATT-BURJK',
  //   color: '#e74c3c',
  //   classes: [
  //     {
  //       name: 'Silver',
  //       ticket_types: [
  //         {
  //           name: 'General',
  //           price: 99,
  //         },
  //         {
  //           name: 'Senior Citizen',
  //           price: 69,
  //         },
  //       ],
  //     },
  //     {
  //       name: 'Platinum',
  //       ticket_types: [
  //         {
  //           name: 'Senior Citizen',
  //           price: 149,
  //         },
  //         {
  //           name: 'General',
  //           price: 99,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'Standard DIR - Single Entry',
  //   description: 'Single Entry Pass for Dubai Ice Rink',
  //   bu_code: 'ICE-RNK',
  //   color: '#f39c12',
  //   classes: [
  //     {
  //       name: 'General',
  //       ticket_types: [
  //         {
  //           name: 'Adult',
  //           price: 80,
  //         },
  //         {
  //           name: 'Child',
  //           price: 65,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'Skating Academy - DIR',
  //   description: 'Skating Academy Tickets per session',
  //   bu_code: 'ICE-RNK',
  //   color: '#9b59b6',
  //   classes: [
  //     {
  //       name: 'General',
  //       ticket_types: [
  //         {
  //           name: 'Adult',
  //           price: 185,
  //         },
  //         {
  //           name: 'Child',
  //           price: 145,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'General - Weekday SKYVW',
  //   description: null,
  //   bu_code: 'SKY-VIEW',
  //   color: '#8b5cf6',
  //   classes: [
  //     {
  //       name: 'Silver',
  //       ticket_types: [
  //         {
  //           name: 'Adult',
  //           price: 199,
  //         },
  //         {
  //           name: 'Child',
  //           price: 149,
  //         },
  //       ],
  //     },
  //     {
  //       name: 'Gold',
  //       ticket_types: [
  //         {
  //           name: 'Child',
  //           price: 249,
  //         },
  //         {
  //           name: 'Adult',
  //           price: 219,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'General - Weekend - SKYVW',
  //   description: null,
  //   bu_code: 'SKY-VIEW',
  //   color: '#8b5cf6',
  //   classes: [
  //     {
  //       name: 'Silver',
  //       ticket_types: [
  //         {
  //           name: 'Adult',
  //           price: 219,
  //         },
  //         {
  //           name: 'Child',
  //           price: 169,
  //         },
  //       ],
  //     },
  //     {
  //       name: 'Gold',
  //       ticket_types: [
  //         {
  //           name: 'Child',
  //           price: 219,
  //         },
  //         {
  //           name: 'Adult',
  //           price: 249,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'Web - ATT - 125',
  //   description: null,
  //   bu_code: 'ATT-BURJK',
  //   color: '#f97316',
  //   classes: [
  //     {
  //       name: 'Silver',
  //       ticket_types: [
  //         {
  //           name: 'Adult',
  //           price: 75,
  //         },
  //         {
  //           name: 'Child',
  //           price: 45,
  //         },
  //       ],
  //     },
  //     {
  //       name: 'Gold',
  //       ticket_types: [
  //         {
  //           name: 'Adult',
  //           price: 65,
  //         },
  //         {
  //           name: 'Child',
  //           price: 35,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'Premium - SKYVW',
  //   description: null,
  //   bu_code: 'SKY-VIEW',
  //   color: '#8b5cf6',
  //   classes: [
  //     {
  //       name: 'Gold',
  //       ticket_types: [
  //         {
  //           name: 'General',
  //           price: 219,
  //         },
  //       ],
  //     },
  //     {
  //       name: 'Platinum',
  //       ticket_types: [
  //         {
  //           name: 'General',
  //           price: 279,
  //         },
  //       ],
  //     },
  //   ],
  // },
  // {
  //   name: 'VIP - SKYVW',
  //   description: null,
  //   bu_code: 'SKY-VIEW',
  //   color: '#06b6d4',
  //   classes: [
  //     {
  //       name: 'Platinum',
  //       ticket_types: [
  //         {
  //           name: 'General',
  //           price: 299,
  //         },
  //       ],
  //     },
  //   ],
  // },
  {
    name: 'Matinee - Dubai Opera',
    description: 'Afternoon performance pricing',
    bu_code: 'DXB-OPERA',
    color: '#c0392b',
    classes: [
      {
        name: 'Silver',
        ticket_types: [
          {
            name: 'Adult',
            price: 250,
          },
          {
            name: 'Child',
            price: 150,
          },
        ],
      },
      {
        name: 'Gold',
        ticket_types: [
          {
            name: 'Adult',
            price: 350,
          },
          {
            name: 'Child',
            price: 200,
          },
        ],
      },
    ],
  },
  {
    name: 'Evening - Dubai Opera',
    description: 'Evening performance pricing',
    bu_code: 'DXB-OPERA',
    color: '#922b21',
    classes: [
      {
        name: 'Gold',
        ticket_types: [
          {
            name: 'Adult',
            price: 450,
          },
          {
            name: 'Child',
            price: 275,
          },
        ],
      },
      {
        name: 'Platinum',
        ticket_types: [
          {
            name: 'Adult',
            price: 650,
          },
          {
            name: 'Child',
            price: 400,
          },
        ],
      },
    ],
  },
  {
    name: 'VIP Boxes - Dubai Opera',
    description: null,
    bu_code: 'DXB-OPERA',
    color: '#d4af37',
    classes: [
      {
        name: 'Platinum',
        ticket_types: [
          {
            name: 'General',
            price: 1200,
          },
        ],
      },
    ],
  },
];

export async function seedPriceCards(organization_id: number) {
  console.log('💳 Seeding Price Cards...');
  const createdPriceCards: number[] = [];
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
    console.warn(
      '⚠️  No ticket classes or types found. Skipping price card class and ticket type mappings.',
    );
  }

  for (const priceCard of priceCards) {
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        code: priceCard.bu_code,
        is_deleted: false,
      },
    });
    if (!businessUnit) {
      console.warn(
        `⚠️  Business unit "${priceCard.bu_code}" not found. Skipping price card "${priceCard.name}".`,
      );
      continue;
    }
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
            business_unit_id: businessUnit.id,
          },
        });
        createdCount++;
      }
      createdPriceCards.push(card.id);

      // Seed mapper tables
      await seedPriceCardMappers(card.id, priceCard, ticketClasses, ticketTypes);
    } catch (error) {
      console.error(`❌ Error seeding price card ${priceCard.name}:`, error);
    }
  }

  console.log(
    `✅ Price Cards seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
  return createdPriceCards;
}

async function seedPriceCardMappers(
  priceCardId: number,
  priceCard: {
    name: string;
    description: string | null;
    color: string;
    classes: Array<{
      name: string;
      ticket_types: Array<{
        name: string;
        price: number;
      }>;
    }>;
  },
  ticketClasses: Array<{ id: number; name: string }>,
  ticketTypes: Array<{ id: number; name: string }>,
) {
  let priceCardClassCount = 0;
  let priceCardTicketTypeCount = 0;

  // Create maps for quick lookup by name
  const ticketClassMap = new Map(ticketClasses.map(tc => [tc.name, tc.id]));
  const ticketTypeMap = new Map(ticketTypes.map(tt => [tt.name, tt.id]));

  // Seed price_card_class mappers for each class defined in priceCard
  for (const classData of priceCard.classes) {
    try {
      // Find ticket class ID by name
      const ticketClassId = ticketClassMap.get(classData.name);
      if (!ticketClassId) {
        console.warn(
          `⚠️  Ticket class "${classData.name}" not found. Skipping for price card "${priceCard.name}".`,
        );
        continue;
      }

      // Check if price_card_class mapper already exists
      let priceCardClass = await prisma.price_card_class.findFirst({
        where: {
          price_card_id: priceCardId,
          ticket_class_id: ticketClassId,
        },
      });

      // Create price_card_class if it doesn't exist
      if (!priceCardClass) {
        priceCardClass = await prisma.price_card_class.create({
          data: {
            price_card_id: priceCardId,
            ticket_class_id: ticketClassId,
          },
        });
        priceCardClassCount++;
      }

      // Seed price_card_ticket_types mappers for each ticket type defined in classData
      for (const ticketTypeData of classData.ticket_types) {
        try {
          // Find ticket type ID by name
          const ticketTypeId = ticketTypeMap.get(ticketTypeData.name);
          if (!ticketTypeId) {
            console.warn(
              `⚠️  Ticket type "${ticketTypeData.name}" not found. Skipping for price card "${priceCard.name}", class "${classData.name}".`,
            );
            continue;
          }

          // Check if price_card_ticket_types mapper already exists
          const existingPriceCardTicketType = await prisma.price_card_ticket_types.findFirst({
            where: {
              price_card_class_id: priceCardClass.id,
              ticket_type_id: ticketTypeId,
            },
          });

          // Use price directly from the data structure
          const finalPrice = Math.round(ticketTypeData.price * 100) / 100; // Round to 2 decimals

          // Create or update price_card_ticket_types mapper
          if (!existingPriceCardTicketType) {
            await prisma.price_card_ticket_types.create({
              data: {
                price_card_class_id: priceCardClass.id,
                ticket_type_id: ticketTypeId,
                price: finalPrice,
              },
            });
            priceCardTicketTypeCount++;
          } else {
            // Update price if it exists
            await prisma.price_card_ticket_types.update({
              where: { id: existingPriceCardTicketType.id },
              data: {
                price: finalPrice,
              },
            });
          }
        } catch (error) {
          console.error(
            `❌ Error seeding price_card_ticket_types for price card ${priceCardId}, ticket class ${classData.name}, ticket type ${ticketTypeData.name}:`,
            error,
          );
        }
      }
    } catch (error) {
      console.error(
        `❌ Error seeding price_card_class for price card ${priceCardId}, ticket class ${classData.name}:`,
        error,
      );
    }
  }

  if (priceCardClassCount > 0 || priceCardTicketTypeCount > 0) {
    console.log(
      `  ✅ Price Card Mappers seeded for ${priceCard.name} (Classes: ${priceCardClassCount}, Ticket Types: ${priceCardTicketTypeCount})`,
    );
  }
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
