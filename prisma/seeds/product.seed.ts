import { prisma } from '../../src/config/prisma';

export async function seedProducts(organization_id: string, business_unit_ids: string[]) {
  console.log('🎫 Seeding Products...');

  if (business_unit_ids.length === 0) {
    throw new Error('Business units must be seeded first. Please run business unit seed.');
  }

  // Get locations for business units
  const businessUnitLocations = new Map<string, { location_id: string; sub_location_id: string }>();
  for (const business_unit_id of business_unit_ids) {
    const location = await prisma.location.findFirst({
      where: {
        business_unit_id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (location) {
      const subLocation = await prisma.sub_location.findFirst({
        where: {
          location_id: location.id,
          is_deleted: false,
        },
        select: { id: true },
      });

      if (subLocation) {
        businessUnitLocations.set(business_unit_id, {
          location_id: location.id,
          sub_location_id: subLocation.id,
        });
      }
    }
  }

  // Get base price card (Weekday)
  const basePriceCard = await prisma.price_card.findFirst({
    where: {
      name: 'Weekday',
      is_deleted: false,
    },
    select: { id: true },
  });

  if (!basePriceCard) {
    throw new Error('Base price card (Weekday) must be seeded first. Please run price card seed.');
  }

  // Get business units with their codes for mapping
  const businessUnits = await prisma.business_unit.findMany({
    where: {
      id: { in: business_unit_ids },
      is_deleted: false,
    },
    select: { id: true, code: true },
  });

  const buMap = new Map<string, string>();
  businessUnits.forEach((bu) => {
    if (bu.code) {
      buMap.set(bu.code, bu.id);
    }
  });

  const products = [
    // Dubai Ice Rink Products
    {
      sku: 'ICE-PUBLIC-001',
      name: 'Public Skating Session',
      short_description: 'Enjoy a fun public skating session',
      description: 'Join us for a public skating session at Dubai Ice Rink. Perfect for individuals and families looking to enjoy ice skating in a fun and relaxed environment.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ICE-RNK',
      is_tax_inclusive: true,
    },
    {
      sku: 'ICE-PRIVATE-001',
      name: 'Private Skating Session',
      short_description: 'Exclusive private ice skating session',
      description: 'Book a private skating session for your group. Perfect for parties, team building, or special occasions. Includes exclusive rink access.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ICE-RNK',
      is_tax_inclusive: true,
    },
    {
      sku: 'ICE-LESSON-001',
      name: 'Ice Skating Lesson',
      short_description: 'Learn to ice skate with professional instructors',
      description: 'Professional ice skating lessons for beginners to advanced skaters. Learn proper techniques, improve your skills, and build confidence on the ice.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ICE-RNK',
      is_tax_inclusive: true,
    },
    // {
    //   sku: 'ICE-BUNDLE-001',
    //   name: 'Ice Skating Experience Bundle',
    //   short_description: 'Complete ice skating experience package',
    //   description: 'Complete ice skating experience including session, skate rental, and coaching. Perfect for first-time visitors.',
    //   product_type: 'BUNDLE' as const,
    //   status: 'PUBLISHED' as const,
    //   business_unit_code: 'ICE-RNK',
    //   is_tax_inclusive: true,
    // },

    // SkyViews Attraction Products
    {
      sku: 'SKY-STANDARD-001',
      name: 'SkyViews Standard Admission',
      short_description: 'Standard admission to SkyViews observation deck',
      description: 'Experience breathtaking panoramic views of Dubai from the SkyViews observation deck. Includes access to the observation deck and interactive exhibits.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'SKY-VIEW',
      is_tax_inclusive: true,
    },
    {
      sku: 'SKY-PREMIUM-001',
      name: 'SkyViews Premium Experience',
      short_description: 'Premium experience with fast track and photo package',
      description: 'Upgrade your SkyViews experience with fast track access, professional photo package, and complimentary refreshments. Perfect for special occasions.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'SKY-VIEW',
      is_tax_inclusive: true,
    },
    {
      sku: 'SKY-VIP-001',
      name: 'SkyViews VIP Experience',
      short_description: 'Exclusive VIP experience with private guide',
      description: 'Ultimate SkyViews experience with private guide, VIP lounge access, premium photo package, and exclusive viewing areas. Includes refreshments.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'SKY-VIEW',
      is_tax_inclusive: true,
    },
    // {
    //   sku: 'SKY-BUNDLE-001',
    //   name: 'SkyViews Family Package',
    //   short_description: 'Family package with multiple experiences',
    //   description: 'Complete family package including standard admission, audio guides, photo package, and refreshments for the whole family.',
    //   product_type: 'BUNDLE' as const,
    //   status: 'PUBLISHED' as const,
    //   business_unit_code: 'SKY-VIEW',
    //   is_tax_inclusive: true,
    // },

    // At The Top (Burj Khalifa) Products
    {
      sku: 'ATT-LEVEL124-001',
      name: 'At The Top - Level 124',
      short_description: 'Admission to Level 124 observation deck',
      description: 'Visit the world-famous Burj Khalifa observation deck on Level 124. Experience stunning 360-degree views of Dubai from 452 meters above ground.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ATT-BURJK',
      is_tax_inclusive: true,
    },
    {
      sku: 'ATT-LEVEL125-001',
      name: 'At The Top - Level 125',
      short_description: 'Admission to Level 125 observation deck',
      description: 'Access to Level 125 observation deck with enhanced viewing experience. Includes interactive exhibits and multimedia presentations about Dubai.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ATT-BURJK',
      is_tax_inclusive: true,
    },
    {
      sku: 'ATT-LEVEL148-001',
      name: 'At The Top Sky - Level 148',
      short_description: 'Premium access to Level 148 (At The Top Sky)',
      description: 'Ultimate Burj Khalifa experience at Level 148 - the highest outdoor observation deck in the world. Includes fast track access, refreshments, and premium photo package.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ATT-BURJK',
      is_tax_inclusive: true,
    },
    // {
    //   sku: 'ATT-BUNDLE-001',
    //   name: 'At The Top Complete Experience',
    //   short_description: 'Complete Burj Khalifa experience package',
    //   description: 'Complete Burj Khalifa experience including access to multiple levels, audio guide, photo package, and refreshments. The ultimate Dubai experience.',
    //   product_type: 'BUNDLE' as const,
    //   status: 'PUBLISHED' as const,
    //   business_unit_code: 'ATT-BURJK',
    //   is_tax_inclusive: true,
    // },
  ];

  let createdCount = 0;
  let updatedCount = 0;

  for (const product of products) {
    try {
      const business_unit_id = buMap.get(product.business_unit_code);
      if (!business_unit_id) {
        console.error(
          `❌ Skipping product ${product.sku}: Business unit ${product.business_unit_code} not found`,
        );
        continue;
      }

      const locationData = businessUnitLocations.get(business_unit_id);
      if (!locationData) {
        console.warn(
          `⚠️ No location found for business unit ${product.business_unit_code}. Creating product without location.`,
        );
      }

      // Check if product exists
      const existing = await prisma.product.findFirst({
        where: {
          sku: product.sku,
          is_deleted: false,
        },
      });

      let productRecord;
      if (existing) {
        productRecord = await prisma.product.update({
          where: { id: existing.id },
          data: {
            name: product.name,
            description: product.description,
            short_description: product.short_description,
            product_type: product.product_type,
            status: product.status,
            base_price_card_id: basePriceCard.id,
            is_tax_inclusive: product.is_tax_inclusive,
            business_unit_id,
            ...(locationData?.location_id && { location_id: locationData.location_id }),
            ...(locationData?.sub_location_id && { sub_location_id: locationData.sub_location_id }),
            organization_id,
          },
        });
        updatedCount++;
      } else {
        productRecord = await prisma.product.create({
          data: {
            sku: product.sku,
            name: product.name,
            description: product.description,
            short_description: product.short_description,
            product_type: product.product_type,
            status: product.status,
            base_price_card_id: basePriceCard.id,
            is_tax_inclusive: product.is_tax_inclusive,
            business_unit_id,
            ...(locationData?.location_id && { location_id: locationData.location_id }),
            ...(locationData?.sub_location_id && { sub_location_id: locationData.sub_location_id }),
            organization_id,
          },
        });
        createdCount++;
      }

      console.log(`  ✅ Product seeded: ${productRecord.name} (${productRecord.sku})`);
    } catch (error) {
      console.error(`❌ Error seeding product ${product.sku}:`, error);
    }
  }

  console.log(
    `✅ Products seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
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

      const business_unit_ids = businessUnits.map((bu) => bu.id);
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

