import { prisma } from '../../src/config/prisma';

export async function seedSaleChannels(): Promise<void> {
  console.log('📱 Seeding sale channel types...');

  const saleChannelTypes = [
    // {
    //   name: 'Mobile App',
    //   code: 'APP',
    //   is_active: true,
    // },
    // {
    //   name: 'Web',
    //   code: 'WEB',
    //   is_active: true,
    // },
    {
      name: 'Point of Sale',
      code: 'POS',
      is_active: true,
    },
    // {
    //   name: 'Kiosk',
    //   code: 'KIOSK',
    //   is_active: true,
    // },
    {
      name: 'Third Party',
      code: 'THIRD_PARTY',
      is_active: true,
    },
    // {
    //   name: 'Group',
    //   code: 'GROUP',
    //   is_active: true,
    // },
  ];

  for (const saleChannelType of saleChannelTypes) {
    const created = await prisma.sale_channel.upsert({
      where: {
        code: saleChannelType.code,
      },
      update: {
        name: saleChannelType.name,
        is_active: saleChannelType.is_active,
      },
      create: {
        name: saleChannelType.name,
        code: saleChannelType.code,
        is_active: saleChannelType.is_active,
      },
    });

    console.log(`  ✅ Sale channel seeded: ${created.name} (${created.code})`);
  }

  console.log('✅ Sale channels seeding completed.');
}

if (require.main === module) {
  (async () => {
    try {
      await seedSaleChannels();
      console.log('Sale channels seeding completed.');
    } catch (err) {
      console.error('Sale channels seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
