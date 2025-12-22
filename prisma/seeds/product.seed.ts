import { prisma } from '../../src/config/prisma';

export async function seedProducts(organization_id: number, business_unit_ids: number[]) {
  console.log('🎫 Seeding Products...');

  if (business_unit_ids.length === 0) {
    throw new Error('Business units must be seeded first. Please run business unit seed.');
  }

  // Get locations for business units
  const businessUnitLocations = new Map<number, { location_id: number; sub_location_id: number }>();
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

  const buMap = new Map<string, number>();
  businessUnits.forEach((bu) => {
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

  const products = [
    // Dubai Ice Rink Products
    {
      name: 'Public Skating Session',
      short_description: 'Enjoy a fun public skating session',
      description: 'Join us for a public skating session at Dubai Ice Rink. Perfect for individuals and families looking to enjoy ice skating in a fun and relaxed environment.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ICE-RNK',
      is_tax_inclusive: true,
    },
    {
      name: 'Private Skating Session',
      short_description: 'Exclusive private ice skating session',
      description: 'Book a private skating session for your group. Perfect for parties, team building, or special occasions. Includes exclusive rink access.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ICE-RNK',
      is_tax_inclusive: true,
    },
    {
      name: 'Ice Skating Lesson',
      short_description: 'Learn to ice skate with professional instructors',
      description: 'Professional ice skating lessons for beginners to advanced skaters. Learn proper techniques, improve your skills, and build confidence on the ice.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ICE-RNK',
      is_tax_inclusive: true,
    },

    // SkyViews Attraction Products
    {
      name: 'SkyViews Standard Admission',
      short_description: 'Standard admission to SkyViews observation deck',
      description: 'Experience breathtaking panoramic views of Dubai from the SkyViews observation deck. Includes access to the observation deck and interactive exhibits.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'SKY-VIEW',
      is_tax_inclusive: true,
    },
    {
      name: 'SkyViews Premium Experience',
      short_description: 'Premium experience with fast track and photo package',
      description: 'Upgrade your SkyViews experience with fast track access, professional photo package, and complimentary refreshments. Perfect for special occasions.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'SKY-VIEW',
      is_tax_inclusive: true,
    },
    {
      name: 'SkyViews VIP Experience',
      short_description: 'Exclusive VIP experience with private guide',
      description: 'Ultimate SkyViews experience with private guide, VIP lounge access, premium photo package, and exclusive viewing areas. Includes refreshments.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'SKY-VIEW',
      is_tax_inclusive: true,
    },

    // At The Top (Burj Khalifa) Products
    {
      name: 'At The Top - Level 124',
      short_description: 'Admission to Level 124 observation deck',
      description: 'Visit the world-famous Burj Khalifa observation deck on Level 124. Experience stunning 360-degree views of Dubai from 452 meters above ground.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ATT-BURJK',
      is_tax_inclusive: true,
    },
    {
      name: 'At The Top - Level 125',
      short_description: 'Admission to Level 125 observation deck',
      description: 'Access to Level 125 observation deck with enhanced viewing experience. Includes interactive exhibits and multimedia presentations about Dubai.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ATT-BURJK',
      is_tax_inclusive: true,
    },
    {
      name: 'At The Top Sky - Level 148',
      short_description: 'Premium access to Level 148 (At The Top Sky)',
      description: 'Ultimate Burj Khalifa experience at Level 148 - the highest outdoor observation deck in the world. Includes fast track access, refreshments, and premium photo package.',
      product_type: 'SINGLE' as const,
      status: 'PUBLISHED' as const,
      business_unit_code: 'ATT-BURJK',
      is_tax_inclusive: true,
    },
  ];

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

      const locationData = businessUnitLocations.get(business_unit_id);
      if (!locationData) {
        console.warn(
          `⚠️ No location found for business unit ${product.business_unit_code}. Creating product without location.`,
        );
      }

      // Check if product exists by name and business unit (since SKU is auto-generated)
      const existing = await prisma.product.findFirst({
        where: {
          name: product.name,
          business_unit_id,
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
            sku,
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
      console.error(`❌ Error seeding product ${product.name}:`, error);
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

