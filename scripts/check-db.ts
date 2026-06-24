import { prisma } from '../src/config/prisma';

async function main() {
  const events = await prisma.product.count({ where: { product_type: 'EVENT', is_deleted: false } });
  const distProducts = await prisma.distributor_products.count({ where: { distributor_id: 1 } });
  const distBUs = await prisma.distributor_business_unit.count({ where: { distributor_id: 1 } });
  const dist = await prisma.distributor.findFirst({
    where: { id: 1 },
    select: { id: true, name: true, is_active: true, is_deleted: true },
  });
  console.log('Events in DB:', events);
  console.log('Distributor:', JSON.stringify(dist));
  console.log('Distributor products linked:', distProducts);
  console.log('Distributor business units linked:', distBUs);
  await prisma.$disconnect();
}

main().catch(console.error);
