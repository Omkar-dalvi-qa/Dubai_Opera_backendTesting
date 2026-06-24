/**
 * Seeds minimal test data needed for E2E tests on a fresh local database.
 * Run: npx ts-node prisma/seeds/test-data.seed.ts
 */
import { prisma } from '../../src/config/prisma';

async function main() {
  console.log('🌱 Seeding E2E test data...');

  // 1. Get the organization and business unit created by the main seed
  const org = await prisma.organization.findFirst();
  const businessUnit = await prisma.business_unit.findFirst();

  if (!org || !businessUnit) {
    throw new Error('Run npm run db:seed first — organization and business_unit are missing.');
  }

  console.log(`✓ Found org: ${org.name} (id=${org.id})`);
  console.log(`✓ Found business unit: ${businessUnit.name} (id=${businessUnit.id})`);

  // 2. Create a test product
  const existing = await prisma.product.findFirst({
    where: { sku: 'TEST-EVENT-001', is_deleted: false },
  });

  const product = existing ?? await prisma.product.create({
    data: {
      product_type: 'EVENT',
      sku: 'TEST-EVENT-001',
      slug: 'test-event-001',
      name: 'Test Event',
      description: 'A test event created for E2E testing',
      short_description: 'Test Event',
      is_tax_inclusive: false,
      is_featured: false,
      status: 'PUBLISHED',
      is_deleted: false,
      organization_id: org.id,
      business_unit_id: businessUnit.id,
    },
  });

  console.log(`✓ Product ready: "${product.name}" (id=${product.id}, slug=${(product as any).slug ?? 'no slug'})`);

  // 3. Get the distributor we created manually
  const distributor = await prisma.distributor.findFirst({
    where: { is_deleted: false, is_active: true },
  });

  if (!distributor) {
    throw new Error('Distributor not found. Create it first in the DB.');
  }

  console.log(`✓ Found distributor: ${distributor.name} (id=${distributor.id})`);

  // 4. Link product to distributor (skip if already linked)
  const existingLink = await prisma.distributor_products.findFirst({
    where: { distributor_id: distributor.id, product_id: product.id },
  });

  if (!existingLink) {
    await prisma.distributor_products.create({
      data: { distributor_id: distributor.id, product_id: product.id },
    });
    console.log('✓ Product linked to distributor');
  } else {
    console.log('✓ Product already linked to distributor');
  }

  // 5. Create additional products for filter/search/sort tests
  const extraProducts = [
    { sku: 'TEST-EVENT-002', slug: 'test-event-002', name: 'Music Concert', product_type: 'EVENT' as const, status: 'PUBLISHED' as const },
    { sku: 'TEST-EVENT-003', slug: 'test-event-003', name: 'Ballet Show',   product_type: 'EVENT' as const, status: 'DRAFT' as const },
    { sku: 'TEST-SINGLE-001', slug: 'test-single-001', name: 'Single Ticket', product_type: 'SINGLE' as const, status: 'PUBLISHED' as const },
    { sku: 'TEST-SINGLE-002', slug: 'test-single-002', name: 'VIP Pass',      product_type: 'SINGLE' as const, status: 'PUBLISHED' as const },
    { sku: 'TEST-BUNDLE-001', slug: 'test-bundle-001', name: 'Family Bundle', product_type: 'BUNDLE' as const, status: 'PUBLISHED' as const },
  ];

  for (const p of extraProducts) {
    const exists = await prisma.product.findFirst({ where: { sku: p.sku, is_deleted: false } });
    if (!exists) {
      await prisma.product.create({
        data: {
          ...p,
          description: `Test product for E2E testing`,
          is_tax_inclusive: false,
          is_featured: false,
          is_deleted: false,
          organization_id: org.id,
          business_unit_id: businessUnit.id,
        },
      });
      console.log(`✓ Created product: ${p.name} (${p.product_type})`);
    } else {
      console.log(`✓ Already exists: ${p.name}`);
    }
  }

  console.log('\n✅ E2E test data ready!');
  console.log(`\nProduct details:`);
  console.log(`  id    : ${product.id}`);
  console.log(`  name  : ${product.name}`);
  console.log(`  status: ${product.status}`);
  console.log(`  type  : ${product.product_type}`);
}

main()
  .catch(err => {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
  })
  .finally(() => process.exit(0));
