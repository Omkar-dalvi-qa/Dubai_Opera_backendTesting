import { prisma } from '../src/config/prisma';

async function main() {
  const products = await prisma.product.findMany({
    where: { sku: { startsWith: 'EVT-' } },
    select: { id: true, name: true, start_date: true, end_date: true },
    orderBy: { id: 'asc' },
    take: 8,
  });

  for (const p of products) {
    const schedules = await prisma.schedule.findMany({
      where: { product_id: p.id, is_deleted: false },
      select: { id: true, start_datetime: true, end_datetime: true, is_active: true },
    });
    const configs = await prisma.event_config.findMany({
      where: { product_id: p.id, is_deleted: false },
      select: { id: true, start_datetime: true, end_datetime: true, schedule_id: true },
    });
    console.log(
      JSON.stringify({
        name: p.name,
        start_date: p.start_date,
        end_date: p.end_date,
        schedules: schedules.length,
        scheduleSample: schedules[0] ?? null,
        configs: configs.length,
        configSample: configs[0] ?? null,
      }),
    );
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
