import { prisma } from '../../src/config/prisma';

// Helper function to generate date strings
const getDate = (daysFromNow: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().split('T')[0];
};

async function seedPricingRules() {
  console.log(
    '🌱 Seeding Pricing Rules with all permutations (including Business Units and Sales Channels)...\n',
  );

  try {
    // Delete all existing pricing rules first
    console.log('🗑️  Deleting existing pricing rules...');
    await prisma.product_pricing_rule_product.deleteMany({});
    await prisma.product_pricing_rule_date.deleteMany({});
    await prisma.product_pricing_rule_weekday.deleteMany({});
    await prisma.product_pricing_rule.deleteMany({});
    console.log('✅ Existing pricing rules deleted\n');

    // Fetch available data
    const products = await prisma.product.findMany({
      where: { is_deleted: false },
      select: { id: true, name: true, business_unit_id: true },
    });

    const priceCards = await prisma.price_card.findMany({
      where: { is_deleted: false },
      select: { id: true, name: true },
    });

    const timeSlots = await prisma.time_slot_range.findMany({
      where: { is_deleted: false },
      select: { id: true },
    });

    const saleChannels = await prisma.sale_channel.findMany({
      where: { is_deleted: false },
      select: { id: true, name: true },
    });

    const businessUnits = await prisma.business_unit.findMany({
      where: { is_deleted: false },
      select: { id: true, name: true },
    });

    if (products.length < 2) {
      console.log('❌ Need at least 2 products to create combinations');
      return;
    }

    if (businessUnits.length === 0) {
      console.log('❌ Need at least 1 business unit to create pricing rules');
      return;
    }

    if (saleChannels.length === 0) {
      console.log('❌ Need at least 1 sale channel to create pricing rules');
      return;
    }

    // Group products by business unit
    const productsByBusinessUnit = new Map<string, typeof products>();
    products.forEach(product => {
      if (product.business_unit_id) {
        if (!productsByBusinessUnit.has(product.business_unit_id)) {
          productsByBusinessUnit.set(product.business_unit_id, []);
        }
        productsByBusinessUnit.get(product.business_unit_id)!.push(product);
      }
    });

    // Get products from first two business units (or use first business unit if only one exists)
    const businessUnitIds = businessUnits.slice(0, 2).map(bu => bu.id);
    const selectedBusinessUnits = businessUnits.slice(0, 2);

    // Get products for selected business units
    const productsForSeeding: typeof products = [];
    businessUnitIds.forEach(buId => {
      const buProducts = productsByBusinessUnit.get(buId) || [];
      if (buProducts.length > 0) {
        productsForSeeding.push(...buProducts.slice(0, 2)); // Take first 2 products from each BU
      }
    });

    if (productsForSeeding.length < 2) {
      console.log('❌ Need at least 2 products from selected business units');
      return;
    }

    const product1Id = productsForSeeding[0].id;
    const product2Id = productsForSeeding[1].id;
    const product1BU = productsForSeeding[0].business_unit_id;
    const product2BU = productsForSeeding[1].business_unit_id;

    console.log(`📦 Using Products: ${productsForSeeding.map(p => p.name).join(', ')}`);
    console.log(`🏢 Business Units: ${selectedBusinessUnits.map(bu => bu.name).join(', ')}`);
    console.log(`💳 Price Cards: ${priceCards.length}`);
    console.log(`⏰ Time Slots: ${timeSlots.length}`);
    console.log(`🛒 Sale Channels: ${saleChannels.length}\n`);

    let ruleCount = 0;

    // Rule Type: ALWAYS
    // Combinations: All business units × All price cards × All sale channels × Products
    for (const businessUnit of selectedBusinessUnits) {
      // Get products for this business unit
      const buProducts = productsByBusinessUnit.get(businessUnit.id) || [];
      if (buProducts.length === 0) continue;

      const buProductIds = buProducts.map(p => p.id);
      const buProduct1Id = buProductIds[0];
      const buProduct2Id = buProductIds[1] || buProductIds[0]; // Use same product if only one

      for (const priceCard of priceCards.slice(0, 5)) {
        // Limit to first 5 price cards to avoid too many combinations
        for (const saleChannel of saleChannels.slice(0, 5)) {
          // Limit to first 5 sale channels
          // Product 1 only
          const rule1 = await prisma.product_pricing_rule.create({
            data: {
              name: `Always - ${businessUnit.name} - ${priceCard.name} - ${saleChannel.name} - Product 1`,
              description: `Always apply ${priceCard.name} pricing for Product 1 via ${saleChannel.name} in ${businessUnit.name}`,
              ruleType: 'ALWAYS',
              price_card_id: priceCard.id,
              business_unit_id: businessUnit.id,
              sale_channel_id: saleChannel.id,
              priority: 0,
              isStackable: false,
              isBlocking: false,
              is_active: true,
              is_deleted: false,
              products: {
                create: [{ product_id: buProduct1Id }],
              },
            },
          });
          ruleCount++;
          console.log(`✅ Created: ${rule1.name} (ID: ${rule1.id})`);

          // Product 2 only (if available)
          if (buProduct2Id !== buProduct1Id) {
            const rule2 = await prisma.product_pricing_rule.create({
              data: {
                name: `Always - ${businessUnit.name} - ${priceCard.name} - ${saleChannel.name} - Product 2`,
                description: `Always apply ${priceCard.name} pricing for Product 2 via ${saleChannel.name} in ${businessUnit.name}`,
                ruleType: 'ALWAYS',
                price_card_id: priceCard.id,
                business_unit_id: businessUnit.id,
                sale_channel_id: saleChannel.id,
                priority: 0,
                isStackable: false,
                isBlocking: false,
                is_active: true,
                is_deleted: false,
                products: {
                  create: [{ product_id: buProduct2Id }],
                },
              },
            });
            ruleCount++;
            console.log(`✅ Created: ${rule2.name} (ID: ${rule2.id})`);

            // Both products
            const rule3 = await prisma.product_pricing_rule.create({
              data: {
                name: `Always - ${businessUnit.name} - ${priceCard.name} - ${saleChannel.name} - Both Products`,
                description: `Always apply ${priceCard.name} pricing for both products via ${saleChannel.name} in ${businessUnit.name}`,
                ruleType: 'ALWAYS',
                price_card_id: priceCard.id,
                business_unit_id: businessUnit.id,
                sale_channel_id: saleChannel.id,
                priority: 0,
                isStackable: false,
                isBlocking: false,
                is_active: true,
                is_deleted: false,
                products: {
                  create: [{ product_id: buProduct1Id }, { product_id: buProduct2Id }],
                },
              },
            });
            ruleCount++;
            console.log(`✅ Created: ${rule3.name} (ID: ${rule3.id})`);
          }
        }
      }
    }

    // Rule Type: DATE_RANGE
    // Combinations: Business Units × Price Cards × Date Ranges × Products
    const dateRanges = [
      { from: getDate(0), to: getDate(30), name: 'Next 30 Days' },
      { from: getDate(30), to: getDate(60), name: 'Days 31-60' },
      { from: getDate(0), to: getDate(90), name: 'Next 90 Days' },
    ];

    for (const businessUnit of selectedBusinessUnits) {
      const buProducts = productsByBusinessUnit.get(businessUnit.id) || [];
      if (buProducts.length === 0) continue;

      const buProductIds = buProducts.map(p => p.id);
      const buProduct1Id = buProductIds[0];
      const buProduct2Id = buProductIds[1] || buProductIds[0];

      for (const priceCard of priceCards.slice(0, 3)) {
        for (const saleChannel of saleChannels.slice(0, 3)) {
          for (const dateRange of dateRanges) {
            // Product 1 only
            const rule1 = await prisma.product_pricing_rule.create({
              data: {
                name: `Date Range - ${businessUnit.name} - ${priceCard.name} - ${dateRange.name} - ${saleChannel.name} - Product 1`,
                description: `${priceCard.name} pricing for Product 1 from ${dateRange.from} to ${dateRange.to} via ${saleChannel.name} in ${businessUnit.name}`,
                ruleType: 'DATE_RANGE',
                price_card_id: priceCard.id,
                business_unit_id: businessUnit.id,
                sale_channel_id: saleChannel.id,
                validFrom: new Date(dateRange.from),
                validTo: new Date(dateRange.to),
                priority: 1,
                isStackable: false,
                isBlocking: false,
                is_active: true,
                is_deleted: false,
                products: {
                  create: [{ product_id: buProduct1Id }],
                },
              },
            });
            ruleCount++;
            console.log(`✅ Created: ${rule1.name} (ID: ${rule1.id})`);

            // Product 2 only (if available)
            if (buProduct2Id !== buProduct1Id) {
              const rule2 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Date Range - ${businessUnit.name} - ${priceCard.name} - ${dateRange.name} - ${saleChannel.name} - Product 2`,
                  description: `${priceCard.name} pricing for Product 2 from ${dateRange.from} to ${dateRange.to} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'DATE_RANGE',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  validFrom: new Date(dateRange.from),
                  validTo: new Date(dateRange.to),
                  priority: 1,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct2Id }],
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule2.name} (ID: ${rule2.id})`);

              // Both products
              const rule3 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Date Range - ${businessUnit.name} - ${priceCard.name} - ${dateRange.name} - ${saleChannel.name} - Both Products`,
                  description: `${priceCard.name} pricing for both products from ${dateRange.from} to ${dateRange.to} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'DATE_RANGE',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  validFrom: new Date(dateRange.from),
                  validTo: new Date(dateRange.to),
                  priority: 1,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct1Id }, { product_id: buProduct2Id }],
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule3.name} (ID: ${rule3.id})`);
            }
          }
        }
      }
    }

    // Rule Type: FIXED_DATE
    // Combinations: Business Units × Price Cards × Fixed Dates × Sale Channels × Products
    const fixedDates = [
      getDate(7), // Next week
      getDate(14), // 2 weeks
      getDate(21), // 3 weeks
      getDate(30), // 1 month
    ];

    for (const businessUnit of selectedBusinessUnits) {
      const buProducts = productsByBusinessUnit.get(businessUnit.id) || [];
      if (buProducts.length === 0) continue;

      const buProductIds = buProducts.map(p => p.id);
      const buProduct1Id = buProductIds[0];
      const buProduct2Id = buProductIds[1] || buProductIds[0];

      for (const priceCard of priceCards.slice(0, 3)) {
        for (const saleChannel of saleChannels.slice(0, 3)) {
          for (const fixedDate of fixedDates) {
            // Product 1 only
            const rule1 = await prisma.product_pricing_rule.create({
              data: {
                name: `Fixed Date - ${businessUnit.name} - ${priceCard.name} - ${fixedDate} - ${saleChannel.name} - Product 1`,
                description: `${priceCard.name} pricing for Product 1 on ${fixedDate} via ${saleChannel.name} in ${businessUnit.name}`,
                ruleType: 'FIXED_DATE',
                price_card_id: priceCard.id,
                business_unit_id: businessUnit.id,
                sale_channel_id: saleChannel.id,
                priority: 2,
                isStackable: false,
                isBlocking: false,
                is_active: true,
                is_deleted: false,
                products: {
                  create: [{ product_id: buProduct1Id }],
                },
                dates: {
                  create: {
                    date: new Date(fixedDate),
                  },
                },
              },
            });
            ruleCount++;
            console.log(`✅ Created: ${rule1.name} (ID: ${rule1.id})`);

            // Product 2 only (if available)
            if (buProduct2Id !== buProduct1Id) {
              const rule2 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Fixed Date - ${businessUnit.name} - ${priceCard.name} - ${fixedDate} - ${saleChannel.name} - Product 2`,
                  description: `${priceCard.name} pricing for Product 2 on ${fixedDate} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'FIXED_DATE',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  priority: 2,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct2Id }],
                  },
                  dates: {
                    create: {
                      date: new Date(fixedDate),
                    },
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule2.name} (ID: ${rule2.id})`);

              // Both products
              const rule3 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Fixed Date - ${businessUnit.name} - ${priceCard.name} - ${fixedDate} - ${saleChannel.name} - Both Products`,
                  description: `${priceCard.name} pricing for both products on ${fixedDate} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'FIXED_DATE',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  priority: 2,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct1Id }, { product_id: buProduct2Id }],
                  },
                  dates: {
                    create: {
                      date: new Date(fixedDate),
                    },
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule3.name} (ID: ${rule3.id})`);
            }
          }
        }
      }
    }

    // Rule Type: TIME_RANGE
    // Combinations: Business Units × Price Cards × Time Slots × Sale Channels × Products
    for (const businessUnit of selectedBusinessUnits) {
      const buProducts = productsByBusinessUnit.get(businessUnit.id) || [];
      if (buProducts.length === 0) continue;

      const buProductIds = buProducts.map(p => p.id);
      const buProduct1Id = buProductIds[0];
      const buProduct2Id = buProductIds[1] || buProductIds[0];

      for (const priceCard of priceCards.slice(0, 3)) {
        for (const saleChannel of saleChannels.slice(0, 3)) {
          for (const timeSlot of timeSlots.slice(0, 3)) {
            // Limit to first 3 time slots
            // Product 1 only
            const rule1 = await prisma.product_pricing_rule.create({
              data: {
                name: `Time Range - ${businessUnit.name} - ${priceCard.name} - Slot ${timeSlot.id} - ${saleChannel.name} - Product 1`,
                description: `${priceCard.name} pricing for Product 1 during time slot ${timeSlot.id} via ${saleChannel.name} in ${businessUnit.name}`,
                ruleType: 'TIME_RANGE',
                price_card_id: priceCard.id,
                business_unit_id: businessUnit.id,
                sale_channel_id: saleChannel.id,
                time_slot_range_id: timeSlot.id,
                priority: 3,
                isStackable: false,
                isBlocking: false,
                is_active: true,
                is_deleted: false,
                products: {
                  create: [{ product_id: buProduct1Id }],
                },
              },
            });
            ruleCount++;
            console.log(`✅ Created: ${rule1.name} (ID: ${rule1.id})`);

            // Product 2 only (if available)
            if (buProduct2Id !== buProduct1Id) {
              const rule2 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Time Range - ${businessUnit.name} - ${priceCard.name} - Slot ${timeSlot.id} - ${saleChannel.name} - Product 2`,
                  description: `${priceCard.name} pricing for Product 2 during time slot ${timeSlot.id} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'TIME_RANGE',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  time_slot_range_id: timeSlot.id,
                  priority: 3,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct2Id }],
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule2.name} (ID: ${rule2.id})`);

              // Both products
              const rule3 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Time Range - ${businessUnit.name} - ${priceCard.name} - Slot ${timeSlot.id} - ${saleChannel.name} - Both Products`,
                  description: `${priceCard.name} pricing for both products during time slot ${timeSlot.id} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'TIME_RANGE',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  time_slot_range_id: timeSlot.id,
                  priority: 3,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct1Id }, { product_id: buProduct2Id }],
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule3.name} (ID: ${rule3.id})`);
            }
          }
        }
      }
    }

    // Rule Type: DAYS
    // Combinations: Business Units × Price Cards × Day Combinations × Sale Channels × Products
    const dayCombinations = [
      { days: ['MON', 'TUE', 'WED', 'THU', 'FRI'], name: 'Weekdays' },
      { days: ['SAT', 'SUN'], name: 'Weekends' },
      { days: ['MON'], name: 'Monday' },
      { days: ['FRI'], name: 'Friday' },
      { days: ['SAT', 'SUN'], name: 'Weekend' },
      { days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], name: 'All Days' },
    ];

    for (const businessUnit of selectedBusinessUnits) {
      const buProducts = productsByBusinessUnit.get(businessUnit.id) || [];
      if (buProducts.length === 0) continue;

      const buProductIds = buProducts.map(p => p.id);
      const buProduct1Id = buProductIds[0];
      const buProduct2Id = buProductIds[1] || buProductIds[0];

      for (const priceCard of priceCards.slice(0, 3)) {
        for (const saleChannel of saleChannels.slice(0, 3)) {
          for (const dayCombo of dayCombinations) {
            // Product 1 only
            const rule1 = await prisma.product_pricing_rule.create({
              data: {
                name: `Days - ${businessUnit.name} - ${priceCard.name} - ${dayCombo.name} - ${saleChannel.name} - Product 1`,
                description: `${priceCard.name} pricing for Product 1 on ${dayCombo.name} via ${saleChannel.name} in ${businessUnit.name}`,
                ruleType: 'DAYS',
                price_card_id: priceCard.id,
                business_unit_id: businessUnit.id,
                sale_channel_id: saleChannel.id,
                priority: 4,
                isStackable: false,
                isBlocking: false,
                is_active: true,
                is_deleted: false,
                products: {
                  create: [{ product_id: buProduct1Id }],
                },
                weekdays: {
                  create: dayCombo.days.map(day => ({
                    dayOfWeek: day as any,
                  })),
                },
              },
            });
            ruleCount++;
            console.log(`✅ Created: ${rule1.name} (ID: ${rule1.id})`);

            // Product 2 only (if available)
            if (buProduct2Id !== buProduct1Id) {
              const rule2 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Days - ${businessUnit.name} - ${priceCard.name} - ${dayCombo.name} - ${saleChannel.name} - Product 2`,
                  description: `${priceCard.name} pricing for Product 2 on ${dayCombo.name} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'DAYS',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  priority: 4,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct2Id }],
                  },
                  weekdays: {
                    create: dayCombo.days.map(day => ({
                      dayOfWeek: day as any,
                    })),
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule2.name} (ID: ${rule2.id})`);

              // Both products
              const rule3 = await prisma.product_pricing_rule.create({
                data: {
                  name: `Days - ${businessUnit.name} - ${priceCard.name} - ${dayCombo.name} - ${saleChannel.name} - Both Products`,
                  description: `${priceCard.name} pricing for both products on ${dayCombo.name} via ${saleChannel.name} in ${businessUnit.name}`,
                  ruleType: 'DAYS',
                  price_card_id: priceCard.id,
                  business_unit_id: businessUnit.id,
                  sale_channel_id: saleChannel.id,
                  priority: 4,
                  isStackable: false,
                  isBlocking: false,
                  is_active: true,
                  is_deleted: false,
                  products: {
                    create: [{ product_id: buProduct1Id }, { product_id: buProduct2Id }],
                  },
                  weekdays: {
                    create: dayCombo.days.map(day => ({
                      dayOfWeek: day as any,
                    })),
                  },
                },
              });
              ruleCount++;
              console.log(`✅ Created: ${rule3.name} (ID: ${rule3.id})`);
            }
          }
        }
      }
    }

    console.log(`\n🎉 Successfully created ${ruleCount} pricing rules with all permutations!`);
  } catch (error) {
    console.error('❌ Error seeding pricing rules:', error);
    throw error;
  }
}

export { seedPricingRules };

if (require.main === module) {
  seedPricingRules()
    .then(() => {
      console.log('Pricing rules seeding completed.');
      process.exit(0);
    })
    .catch(err => {
      console.error('❌ Pricing rules seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
