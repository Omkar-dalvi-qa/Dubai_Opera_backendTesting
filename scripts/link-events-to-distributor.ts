import { prisma } from '../src/config/prisma';

async function main() {
  const events = await prisma.product.findMany({
    where: { product_type: 'EVENT', is_deleted: false, status: 'PUBLISHED' },
    select: { id: true, name: true },
  });
  console.log(`Found ${events.length} events`);

  const existing = await prisma.distributor_products.findMany({
    where: { distributor_id: 1 },
    select: { product_id: true },
  });
  const existingIds = new Set(existing.map(e => e.product_id));

  const toCreate = events
    .filter(e => !existingIds.has(e.id))
    .map(e => ({ distributor_id: 1, product_id: e.id }));

  if (toCreate.length === 0) {
    console.log('All events already linked to distributor 1');
  } else {
    await prisma.distributor_products.createMany({ data: toCreate });
    console.log(`Linked ${toCreate.length} events to distributor 1`);
  }

  await prisma.$disconnect();
}

main().catch(console.error);
