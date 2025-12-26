import { prisma } from '../../src/config/prisma';
import { product_type, product_status } from '@prisma/client';

// const products = [
//   // Dubai Ice Rink Products
//   {
//     name: 'Public Skating Session',
//     short_description: 'Enjoy a fun public skating session',
//     description: 'Join us for a public skating session at Dubai Ice Rink. Perfect for individuals and families looking to enjoy ice skating in a fun and relaxed environment.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'ICE-RNK',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'adventure-sports',
//     time_slots: ['09:00-12:00', '12:00-17:00', '17:00-21:00'],
//     addons: ['Gloves'],
//     sale_channels: ['APP', 'WEB', 'POS'],
//   },
//   {
//     name: 'Private Skating Session',
//     short_description: 'Exclusive private ice skating session',
//     description: 'Book a private skating session for your group. Perfect for parties, team building, or special occasions. Includes exclusive rink access.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'ICE-RNK',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'adventure-sports',
//     time_slots: ['09:00-23:59'],
//     addons: ['Gloves'],
//     sale_channels: ['APP', 'WEB', 'POS'],
//   },
//   {
//     name: 'Ice Skating Lesson',
//     short_description: 'Learn to ice skate with professional instructors',
//     description: 'Professional ice skating lessons for beginners to advanced skaters. Learn proper techniques, improve your skills, and build confidence on the ice.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'ICE-RNK',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'adventure-sports',
//     time_slots: ['09:00-12:00', '12:00-17:00'],
//     addons: ['Gloves'],
//     sale_channels: ['APP', 'WEB'],
//   },

//   // SkyViews Attraction Products
//   {
//     name: 'SkyViews Standard Admission',
//     short_description: 'Standard admission to SkyViews observation deck',
//     description: 'Experience breathtaking panoramic views of Dubai from the SkyViews observation deck. Includes access to the observation deck and interactive exhibits.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'SKY-VIEW',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'tours-sightseeing',
//     time_slots: ['09:00-23:59'],
//     addons: [],
//     sale_channels: ['APP', 'WEB', 'POS', 'KIOSK'],
//   },
//   {
//     name: 'SkyViews Premium Experience',
//     short_description: 'Premium experience with fast track and photo package',
//     description: 'Upgrade your SkyViews experience with fast track access, professional photo package, and complimentary refreshments. Perfect for special occasions.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'SKY-VIEW',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'tours-sightseeing',
//     time_slots: ['09:00-23:59'],
//     addons: ['Premium Package'],
//     sale_channels: ['APP', 'WEB', 'POS'],
//   },
//   {
//     name: 'SkyViews VIP Experience',
//     short_description: 'Exclusive VIP experience with private guide',
//     description: 'Ultimate SkyViews experience with private guide, VIP lounge access, premium photo package, and exclusive viewing areas. Includes refreshments.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'SKY-VIEW',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'tours-sightseeing',
//     time_slots: ['09:00-23:59'],
//     addons: ['Luxury Package', 'Premium Package'],
//     sale_channels: ['APP', 'WEB', 'POS'],
//   },

//   // At The Top (Burj Khalifa) Products
//   {
//     name: 'At The Top - Level 124',
//     short_description: 'Admission to Level 124 observation deck',
//     description: 'Visit the world-famous Burj Khalifa observation deck on Level 124. Experience stunning 360-degree views of Dubai from 452 meters above ground.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'ATT-BURJK',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'tours-sightseeing',
//     time_slots: ['09:00-23:59'],
//     addons: ['VR Experience'],
//     sale_channels: ['APP', 'WEB', 'POS', 'KIOSK', 'THIRD_PARTY'],
//   },
//   {
//     name: 'At The Top - Level 125',
//     short_description: 'Admission to Level 125 observation deck',
//     description: 'Access to Level 125 observation deck with enhanced viewing experience. Includes interactive exhibits and multimedia presentations about Dubai.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'ATT-BURJK',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'tours-sightseeing',
//     time_slots: ['09:00-23:59'],
//     addons: ['VR Experience', 'Premium Package'],
//     sale_channels: ['APP', 'WEB', 'POS', 'KIOSK'],
//   },
//   {
//     name: 'At The Top Sky - Level 148',
//     short_description: 'Premium access to Level 148 (At The Top Sky)',
//     description: 'Ultimate Burj Khalifa experience at Level 148 - the highest outdoor observation deck in the world. Includes fast track access, refreshments, and premium photo package.',
//     product_type: 'SINGLE' as const,
//     status: 'PUBLISHED' as const,
//     business_unit_code: 'ATT-BURJK',
//     is_tax_inclusive: true,
//     base_price_card: 'Weekday',
//     category: 'tours-sightseeing',
//     time_slots: ['09:00-23:59'],
//     addons: ['Limited Edition Gold Note', 'Luxury Package', 'Premium Package', 'VR Experience'],
//     sale_channels: ['APP', 'WEB', 'POS'],
//   },
// ];

const products = [
  {
    name: 'Ice Skating',
    short_description: 'Learn to ice skate with professional instructors',
    description:
      'Professional ice skating lessons for beginners to advanced skaters. Learn proper techniques, improve your skills, and build confidence on the ice.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'ICE-RNK',
    is_tax_inclusive: true,
    base_price_card: 'Standard DIR - Single Entry',
    category: 'adventure-sports',
    time_slots: ['11:45-12:30', '10:00-10:45', '15:00-16:00', '13:00-14:00', '11:00-12:00'],
    addons: ['Gloves', 'Seal', 'Snowman'],
    sale_channels: ['POS', 'WEB', 'APP'],
  },
  {
    name: 'Ice Skating Lesson',
    short_description: 'Learn to ice skate with professional instructors',
    description:
      'Professional ice skating lessons for beginners to advanced skaters. Learn proper techniques, improve your skills, and build confidence on the ice.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'ICE-RNK',
    is_tax_inclusive: true,
    base_price_card: 'Skating Academy - DIR',
    category: null,
    time_slots: ['11:45-12:30', '10:00-10:45', '15:00-16:00', '13:00-14:00', '11:00-12:00'],
    addons: ['Snowman', 'Seal', 'Gloves'],
    sale_channels: ['POS', 'WEB', 'APP'],
  },
  {
    name: 'SkyViews Standard Admission',
    short_description: 'Standard admission to SkyViews observation deck',
    description:
      'Experience breathtaking panoramic views of Dubai from the SkyViews observation deck. Includes access to the observation deck and interactive exhibits.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'SKY-VIEW',
    is_tax_inclusive: true,
    base_price_card: 'General - Weekday SKYVW',
    category: null,
    time_slots: ['9:00-10:00', '12:00-17:00', '9:00-12:00', '17:00-21:00', '21:00-23:59'],
    addons: [
      'Limited Edition Gold Note',
      'Luxury Package',
      'Cafe',
      'Cafe + Retail',
      'Classic Package',
      'VR Experience',
      'Premium Package',
    ],
    sale_channels: ['POS', 'WEB', 'APP'],
  },
  {
    name: 'SkyViews Premium Experience',
    short_description: 'Premium experience with fast track and photo package',
    description:
      'Upgrade your SkyViews experience with fast track access, professional photo package, and complimentary refreshments. Perfect for special occasions.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'SKY-VIEW',
    is_tax_inclusive: true,
    base_price_card: 'Premium - SKYVW',
    category: null,
    time_slots: ['9:00-10:00', '12:00-17:00', '9:00-12:00', '17:00-21:00', '21:00-23:59'],
    addons: [
      'Classic Package',
      'Limited Edition Gold Note',
      'Luxury Package',
      'Premium Package',
      'VR Experience',
      'Cafe + Retail',
      'Cafe',
    ],
    sale_channels: ['POS', 'WEB', 'APP'],
  },
  {
    name: 'SkyViews VIP Experience',
    short_description: 'Exclusive VIP experience with private guide',
    description:
      'Ultimate SkyViews experience with private guide, VIP lounge access, premium photo package, and exclusive viewing areas. Includes refreshments.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'SKY-VIEW',
    is_tax_inclusive: true,
    base_price_card: 'VIP - SKYVW',
    category: null,
    time_slots: ['9:00-10:00', '12:00-17:00', '9:00-12:00', '17:00-21:00', '21:00-23:59'],
    addons: [
      'Classic Package',
      'Limited Edition Gold Note',
      'Luxury Package',
      'Premium Package',
      'Cafe',
      'Cafe + Retail',
    ],
    sale_channels: ['POS', 'WEB', 'APP'],
  },

  {
    name: 'At The Top - Level 125',
    short_description: 'Admission to Level 125 observation deck',
    description:
      'Access to Level 125 observation deck with enhanced viewing experience. Includes interactive exhibits and multimedia presentations about Dubai.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'ATT-BURJK',
    is_tax_inclusive: true,
    base_price_card: 'Web - ATT - 125',
    category: 'tours-sightseeing',
    time_slots: ['9:00-10:00', '12:00-17:00', '9:00-12:00', '17:00-21:00', '21:00-23:59'],
    addons: ['Classic Package', 'Limited Edition Gold Note', 'Luxury Package', 'Premium Package'],
    sale_channels: ['POS', 'WEB', 'APP'],
  },
  {
    name: 'At The Top Sky - Level 148',
    short_description: 'Premium access to Level 148 (At The Top Sky)',
    description:
      'Ultimate Burj Khalifa experience at Level 148 - the highest outdoor observation deck in the world. Includes fast track access, refreshments, and premium photo package.',
    product_type: 'SINGLE',
    status: 'PUBLISHED',
    business_unit_code: 'ATT-BURJK',
    is_tax_inclusive: true,
    base_price_card: 'Web - ATT',
    category: null,
    time_slots: ['9:00-10:00', '12:00-17:00', '9:00-12:00', '17:00-21:00', '21:00-23:59'],
    addons: ['Classic Package', 'Limited Edition Gold Note', 'Luxury Package'],
    sale_channels: ['POS', 'WEB', 'APP'],
  },
];

export async function seedProducts(organization_id: number, business_unit_ids: number[]) {
  console.log('🎫 Seeding Products...');

  if (business_unit_ids.length === 0) {
    throw new Error('Business units must be seeded first. Please run business unit seed.');
  }

  // Get locations for business units
  // const businessUnitLocations = new Map<number, { location_id: number; sub_location_id: number }>();
  // for (const business_unit_id of business_unit_ids) {
  //   const location = await prisma.location.findFirst({
  //     where: {
  //       business_unit_id,
  //       is_deleted: false,
  //     },
  //     select: { id: true },
  //   });

  //   if (location) {
  //     const subLocation = await prisma.sub_location.findFirst({
  //       where: {
  //         location_id: location.id,
  //         is_deleted: false,
  //       },
  //       select: { id: true },
  //     });

  //     if (subLocation) {
  //       businessUnitLocations.set(business_unit_id, {
  //         location_id: location.id,
  //         sub_location_id: subLocation.id,
  //       });
  //     }
  //   }
  // }

  // Get all price cards for lookup by name
  const priceCards = await prisma.price_card.findMany({
    where: {
      is_deleted: false,
    },
    select: { id: true, name: true },
  });
  const priceCardMap = new Map(priceCards.map(pc => [pc.name, pc.id]));

  // Get business units with their codes for mapping
  const businessUnits = await prisma.business_unit.findMany({
    where: {
      id: { in: business_unit_ids },
      is_deleted: false,
    },
    select: { id: true, code: true },
  });

  const buMap = new Map<string, number>();
  businessUnits.forEach(bu => {
    if (bu.code) {
      buMap.set(bu.code, bu.id);
    }
  });

  // Helper function to generate SKU based on business unit code
  const generateSku = async (businessUnitCode: string): Promise<string> => {
    // Find the highest number for this business unit code
    const existingProducts = await prisma.product.findMany({
      where: {
        organization_id,
        sku: {
          startsWith: `${businessUnitCode}-`,
        },
        is_deleted: false,
      },
      select: {
        sku: true,
      },
      orderBy: {
        sku: 'desc',
      },
      take: 1,
    });

    let nextNumber = 1;
    if (existingProducts.length > 0 && existingProducts[0]) {
      const lastSku = existingProducts[0].sku;
      if (lastSku) {
        const match = lastSku.match(/-(\d+)$/);
        if (match && match[1]) {
          nextNumber = parseInt(match[1], 10) + 1;
        }
      }
    }

    return `${businessUnitCode}-${nextNumber.toString().padStart(3, '0')}`;
  };

  let createdCount = 0;
  let updatedCount = 0;

  for (const product of products) {
    try {
      const business_unit_id = buMap.get(product.business_unit_code);
      if (!business_unit_id) {
        console.error(
          `❌ Skipping product ${product.name}: Business unit ${product.business_unit_code} not found`,
        );
        continue;
      }

      // Generate SKU based on business unit code
      const sku = await generateSku(product.business_unit_code);

      // const locationData = businessUnitLocations.get(business_unit_id);
      // if (!locationData) {
      //   console.warn(
      //     `⚠️ No location found for business unit ${product.business_unit_code}. Creating product without location.`,
      //   );
      // }

      // Check if product exists by name and business unit (since SKU is auto-generated)
      const existing = await prisma.product.findFirst({
        where: {
          name: product.name,
          business_unit_id,
          is_deleted: false,
        },
      });

      // Find base price card by name
      const basePriceCardId = product.base_price_card
        ? priceCardMap.get(product.base_price_card) || null
        : null;

      if (product.base_price_card && !basePriceCardId) {
        console.warn(
          `⚠️  Base price card "${product.base_price_card}" not found for product "${product.name}". Creating without base price card.`,
        );
      }

      let productRecord;
      if (existing) {
        productRecord = await prisma.product.update({
          where: { id: existing.id },
          data: {
            name: product.name,
            description: product.description,
            short_description: product.short_description,
            product_type: product.product_type as product_type,
            status: product.status as product_status,
            base_price_card_id: basePriceCardId,
            is_tax_inclusive: product.is_tax_inclusive,
            business_unit_id,
            // ...(locationData?.location_id && { location_id: locationData.location_id }),
            // ...(locationData?.sub_location_id && { sub_location_id: locationData.sub_location_id }),
            organization_id,
          },
        });
        updatedCount++;
      } else {
        productRecord = await prisma.product.create({
          data: {
            sku,
            name: product.name,
            description: product.description,
            short_description: product.short_description,
            product_type: product.product_type as product_type,
            status: product.status as product_status,
            base_price_card_id: basePriceCardId,
            is_tax_inclusive: product.is_tax_inclusive,
            business_unit_id,
            // ...(locationData?.location_id && { location_id: locationData.location_id }),
            // ...(locationData?.sub_location_id && { sub_location_id: locationData.sub_location_id }),
            organization_id,
          },
        });
        createdCount++;
      }

      console.log(`  ✅ Product seeded: ${productRecord.name} (${productRecord.sku})`);
    } catch (error) {
      console.error(`❌ Error seeding product ${product.name}:`, error);
    }
  }

  console.log(
    `✅ Products seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );

  // Seed mapper tables
  await seedProductMappers(organization_id, products);
}

async function seedProductMappers(
  organization_id: number,
  // business_unit_ids: number[],
  productData: Array<{
    name: string;
    category: string | null;
    time_slots: string[];
    addons: string[];
    sale_channels: string[];
  }>,
) {
  console.log('🔗 Seeding Product Mappers...');

  // Get all products for the organization
  const products = await prisma.product.findMany({
    where: {
      organization_id,
      is_deleted: false,
    },
    select: {
      id: true,
      name: true,
      business_unit_id: true,
    },
  });

  if (products.length === 0) {
    console.warn('⚠️ No products found. Skipping product mapper seeds.');
    return;
  }

  // Get all time slot ranges with their times for matching
  const timeSlotRanges = await prisma.time_slot_range.findMany({
    where: {
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      start_time: true,
      end_time: true,
    },
  });

  // Helper function to format time as HH:mm
  const formatTime = (date: Date): string => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // Helper function to check if time represents end of day (23:59 or 23:59:59)
  const isEndOfDay = (date: Date): boolean => {
    return date.getHours() === 23 && date.getMinutes() === 59;
  };

  // Helper function to match time slot range by time string (e.g., "09:00-12:00")
  const findTimeSlotByRange = (timeRange: string): number | null => {
    const [startStr, endStr] = timeRange.split('-');
    if (!startStr || !endStr) return null;

    for (const tsr of timeSlotRanges) {
      const tsrStart = formatTime(tsr.start_time);
      const tsrEnd = formatTime(tsr.end_time);
      const tsrIsEndOfDay = isEndOfDay(tsr.end_time);
      const rangeIsEndOfDay = endStr === '23:59';

      // Match start time
      if (tsrStart !== startStr) continue;

      // Match end time - handle both exact match and end-of-day cases
      if (tsrEnd === endStr || (rangeIsEndOfDay && tsrIsEndOfDay)) {
        return tsr.id;
      }
    }
    return null;
  };

  // Get categories
  const categories = await prisma.category.findMany({
    where: {
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      slug: true,
    },
  });
  const categoryMap = new Map(categories.map(cat => [cat.slug, cat.id]));

  // Get addons
  const addons = await prisma.addon.findMany({
    where: {
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      name: true,
    },
  });
  const addonMap = new Map(addons.map(addon => [addon.name, addon.id]));

  // Get sale channels
  const saleChannels = await prisma.sale_channel.findMany({
    where: {
      is_active: true,
    },
    select: {
      id: true,
      code: true,
    },
  });
  const saleChannelMap = new Map(saleChannels.map(sc => [sc.code, sc.id]));

  // Get price cards for product prices
  const priceCards = await prisma.price_card.findMany({
    where: {
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      name: true,
    },
  });
  const priceCardMap = new Map(priceCards.map(pc => [pc.name, pc.id]));

  // Create a map of product names to product data
  const productDataMap = new Map(productData.map(pd => [pd.name, pd]));

  let productTimeSlotCount = 0;
  let productCategoryCount = 0;
  let productAddonCount = 0;
  let productPriceCount = 0;

  for (const product of products) {
    try {
      const productInfo = productDataMap.get(product.name);
      if (!productInfo) {
        console.warn(`⚠️  Product data not found for "${product.name}". Skipping mappers.`);
        continue;
      }

      // 1. Seed product_time_slot
      for (const timeSlotRange of productInfo.time_slots) {
        const timeSlotRangeId = findTimeSlotByRange(timeSlotRange);
        if (!timeSlotRangeId) {
          console.warn(
            `⚠️  Time slot range "${timeSlotRange}" not found for product "${product.name}". Skipping.`,
          );
          continue;
        }

        const existingProductTimeSlot = await prisma.product_time_slot.findFirst({
          where: {
            product_id: product.id,
            time_slot_range_id: timeSlotRangeId,
            is_deleted: false,
          },
        });

        if (!existingProductTimeSlot) {
          await prisma.product_time_slot.create({
            data: {
              product_id: product.id,
              time_slot_range_id: timeSlotRangeId,
              is_active: true,
              is_deleted: false,
            },
          });
          productTimeSlotCount++;
        }
      }

      // 2. Seed product_category
      const categoryId = productInfo.category ? categoryMap.get(productInfo.category) : null;
      if (categoryId) {
        const existingProductCategory = await prisma.product_category.findFirst({
          where: {
            product_id: product.id,
            category_id: categoryId,
          },
        });

        if (!existingProductCategory) {
          await prisma.product_category.create({
            data: {
              product_id: product.id,
              category_id: categoryId,
            },
          });
          productCategoryCount++;
        }
      }

      // 3. Seed product_addon
      for (const addonName of productInfo.addons) {
        const addonId = addonMap.get(addonName);
        if (!addonId) {
          console.warn(
            `⚠️  Addon "${addonName}" not found for product "${product.name}". Skipping.`,
          );
          continue;
        }

        const existingProductAddon = await prisma.product_addon.findFirst({
          where: {
            product_id: product.id,
            addon_id: addonId,
          },
        });

        if (!existingProductAddon) {
          await prisma.product_addon.create({
            data: {
              product_id: product.id,
              addon_id: addonId,
            },
          });
          productAddonCount++;
        }
      }

      // 4. Seed product_price (map products to sale channels)
      // Use Weekday as default price card if available
      const defaultPriceCardId = priceCardMap.get('Weekday') || null;

      for (const saleChannelCode of productInfo.sale_channels) {
        const saleChannelId = saleChannelMap.get(saleChannelCode);
        if (!saleChannelId) {
          console.warn(
            `⚠️  Sale channel "${saleChannelCode}" not found for product "${product.name}". Skipping.`,
          );
          continue;
        }

        const existingProductPrice = await prisma.product_price.findFirst({
          where: {
            product_id: product.id,
            sale_channel_id: saleChannelId,
            is_deleted: false,
          },
        });

        if (!existingProductPrice) {
          await prisma.product_price.create({
            data: {
              product_id: product.id,
              price_card_id: defaultPriceCardId,
              sale_channel_id: saleChannelId,
              is_active: true,
              is_deleted: false,
            },
          });
          productPriceCount++;
        }
      }
    } catch (error) {
      console.error(`❌ Error seeding mappers for product ${product.name}:`, error);
    }
  }

  console.log(
    `✅ Product Mappers seeded successfully! (Time Slots: ${productTimeSlotCount}, Categories: ${productCategoryCount}, Addons: ${productAddonCount}, Prices: ${productPriceCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');

      const businessUnits = await prisma.business_unit.findMany({
        where: { organization_id: organization.id, is_deleted: false },
        select: { id: true },
      });

      if (businessUnits.length === 0) {
        throw new Error('Business units must be seeded first.');
      }

      const business_unit_ids = businessUnits.map(bu => bu.id);
      await seedProducts(organization.id, business_unit_ids);
      console.log('Product seeding completed.');
    } catch (err) {
      console.error('Product seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
