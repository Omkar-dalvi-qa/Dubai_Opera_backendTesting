/**
 * Script to delete all pricing rules from the database
 * 
 * WARNING: This will permanently delete all pricing rules and related data.
 * Use with caution!
 * 
 * Run with: npx tsx scripts/delete-pricing-rules.ts
 */

import { prisma } from '../src/config/prisma';

async function deleteAllPricingRules() {
  try {
    console.log('Starting deletion of all pricing rules...');

    // Use transaction to ensure all deletions succeed or none do
    await prisma.$transaction(async (tx) => {
      // 1. Update schedule records to remove pricing_rule_id reference (don't delete schedules, just clear the reference)
      // This prevents foreign key constraint issues
      const scheduleCount = await tx.schedule.updateMany({
        where: {
          pricing_rule_id: {
            not: null,
          },
        },
        data: {
          pricing_rule_id: null,
        },
      });
      console.log(`Updated ${scheduleCount.count} schedule records (removed pricing_rule_id reference)`);

      // 2. Delete product_pricing_rule_weekday records
      const weekdayCount = await tx.product_pricing_rule_weekday.deleteMany({});
      console.log(`Deleted ${weekdayCount.count} weekday records`);

      // 3. Delete product_pricing_rule_date records
      const dateCount = await tx.product_pricing_rule_date.deleteMany({});
      console.log(`Deleted ${dateCount.count} date records`);

      // 4. Delete product_pricing_rule_product records (has cascade, but being explicit)
      const productCount = await tx.product_pricing_rule_product.deleteMany({});
      console.log(`Deleted ${productCount.count} product association records`);

      // 5. Finally, delete all pricing rules
      const ruleCount = await tx.product_pricing_rule.deleteMany({});
      console.log(`Deleted ${ruleCount.count} pricing rule records`);
    });

    console.log('✅ All pricing rules deleted successfully!');
  } catch (error) {
    console.error('❌ Error deleting pricing rules:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
deleteAllPricingRules();

