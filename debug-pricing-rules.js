const { PrismaClient } = require('@prisma/client');

async function debugPricingRules() {
  const prisma = new PrismaClient();

  try {
    console.log('🔍 Checking Pricing Rules in Database...\n');

    // Check all pricing rules (including soft deleted ones)
    const allPricingRules = await prisma.product_pricing_rule.findMany({
      include: {
        price_card: true,
        products: {
          include: {
            product: true,
          },
        },
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    console.log(`📊 Total pricing rules in database: ${allPricingRules.length}\n`);

    allPricingRules.forEach((rule, index) => {
      console.log(`${index + 1}. ${rule.name || 'Unnamed Rule'}`);
      console.log(`   ID: ${rule.id}`);
      console.log(`   Rule Type: ${rule.ruleType}`);
      console.log(`   Price Card: ${rule.price_card?.name || 'None'}`);
      console.log(`   Products: ${rule._count.products}`);
      console.log(`   Active: ${rule.is_active}`);
      console.log(`   Deleted: ${rule.is_deleted}`);
      console.log(`   Created: ${rule.created_at}`);
      console.log('');
    });

    // Check active, non-deleted pricing rules
    const activePricingRules = await prisma.product_pricing_rule.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      include: {
        price_card: true,
        products: {
          include: {
            product: true,
          },
        },
      },
    });

    console.log(`✅ Active pricing rules: ${activePricingRules.length}\n`);

    // Test the query that the service uses
    console.log('🔍 Testing service query logic...\n');

    const where = {
      is_deleted: false,
    };

    const selectFields = {
      id: true,
      name: true,
      description: true,
      ruleType: true,
      price_card_id: true,
      price_card: {
        select: {
          id: true,
          name: true,
          color: true,
        },
      },
      validFrom: true,
      validTo: true,
      time_slot_range_id: true,
      time_slot_range: {
        select: {
          id: true,
          start_time: true,
          end_time: true,
        },
      },
      sale_channel_id: true,
      sale_channel: {
        select: {
          id: true,
          name: true,
        },
      },
      priority: true,
      isStackable: true,
      isBlocking: true,
      is_active: true,
      products: {
        select: {
          product: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      dates: {
        select: {
          id: true,
          date: true,
        },
      },
      weekdays: {
        select: {
          id: true,
          dayOfWeek: true,
        },
      },
    };

    const serviceResults = await prisma.product_pricing_rule.findMany({
      where,
      select: selectFields,
    });

    console.log(`📋 Service query results: ${serviceResults.length}`);

    if (serviceResults.length > 0) {
      serviceResults.forEach((rule, index) => {
        console.log(
          `   ${index + 1}. ${rule.name || 'Unnamed'} (${rule.id}) - Active: ${rule.is_active}`,
        );
      });
    }
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugPricingRules();


