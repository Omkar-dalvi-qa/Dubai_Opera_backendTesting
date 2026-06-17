import { prisma } from '../src/config/prisma';

async function main() {
  const seasons = await prisma.event_season.findMany({
    where: { is_deleted: false },
    select: { id: true, name: true, slug: true },
  });
  const screens = await prisma.screen.findMany({
    where: { is_deleted: false, name: { in: ['Main Auditorium', 'Studio'] } },
    select: { id: true, name: true },
  });
  const products = await prisma.product.findMany({
    where: { sku: { startsWith: 'EVT-' } },
    take: 3,
    select: {
      id: true,
      name: true,
      event_default_duration: true,
      event_season_id: true,
      screen_id: true,
      event_season: { select: { name: true } },
      screen: { select: { name: true } },
    },
  });
  console.log('seasons', seasons);
  console.log('screens', screens);
  console.log('products', products);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
