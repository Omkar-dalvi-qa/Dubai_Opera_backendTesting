import { prisma } from '../src/config/prisma';

async function main() {
  // Get the THIRD_PARTY sale channel
  const saleChannel = await prisma.sale_channel.findFirst({
    where: { code: 'THIRD_PARTY', is_active: true, is_deleted: false },
    select: { id: true, code: true },
  });
  if (!saleChannel) { console.error('THIRD_PARTY sale channel not found'); return; }
  console.log('Sale channel:', saleChannel);

  // Get all schedules for EVENT products
  const schedules = await prisma.schedule.findMany({
    where: { is_deleted: false, product: { product_type: 'EVENT', is_deleted: false } },
    select: { id: true },
  });
  console.log('Event schedules found:', schedules.length);

  let created = 0;
  let skipped = 0;
  for (const schedule of schedules) {
    const existing = await prisma.schedule_sale_channel_override.findFirst({
      where: { schedule_id: schedule.id, sale_channel_id: saleChannel.id },
    });
    if (existing) { skipped++; continue; }

    await prisma.schedule_sale_channel_override.create({
      data: {
        schedule_id: schedule.id,
        sale_channel_id: saleChannel.id,
        distributor_ids: [1],
        is_active: true,
        is_deleted: false,
      },
    });
    created++;
  }

  console.log(`Done — created: ${created}, skipped: ${skipped}`);
  await prisma.$disconnect();
}

main().catch(console.error);
