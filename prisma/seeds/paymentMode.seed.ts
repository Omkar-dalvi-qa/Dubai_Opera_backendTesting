import { prisma } from '../../src/config/prisma';

export async function seedPaymentModes(): Promise<void> {
  console.log('💳 Seeding payment modes...');

  const paymentModes = [
    {
      name: 'Cash',
      code: 'CASH',
      description: 'Cash payment method',
      is_active: true,
    },
    {
      name: 'Card',
      code: 'CARD',
      description: 'Card payment method (Credit/Debit)',
      is_active: true,
    },
    {
      name: 'Points',
      code: 'POINTS',
      description: 'Loyalty points redemption',
      is_active: true,
    },
    {
      name: 'Gift Card',
      code: 'GIFT_CARD',
      description: 'Gift card payment method',
      is_active: true,
    },
    {
      name: 'Scan Pay',
      code: 'SCAN_PAY',
      description: 'Scan and pay using QR code or mobile payment',
      is_active: true,
    },
    {
      name: 'Split Bill',
      code: 'SPLIT_BILL',
      description: 'Split bill payment method',
      is_active: true,
    },
  ];

  for (const paymentMode of paymentModes) {
    const created = await prisma.payment_mode.upsert({
      where: {
        code: paymentMode.code,
      },
      update: {
        name: paymentMode.name,
        description: paymentMode.description,
        is_active: paymentMode.is_active,
      },
      create: {
        name: paymentMode.name,
        code: paymentMode.code,
        description: paymentMode.description,
        is_active: paymentMode.is_active,
      },
    });

    console.log(`  ✅ Payment mode seeded: ${created.name} (${created.code})`);
  }

  console.log('✅ Payment modes seeding completed.');
}

if (require.main === module) {
  (async () => {
    try {
      await seedPaymentModes();
      console.log('Payment modes seeding completed.');
    } catch (err) {
      console.error('Payment modes seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

