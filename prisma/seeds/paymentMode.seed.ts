import { prisma } from '../../src/config/prisma';

export async function seedPaymentModes(): Promise<void> {
  console.log('💳 Seeding payment modes...');

  const paymentModes = [
    {
      name: 'Cash',
      code: 'CASH',
      description: 'Cash payment method for on-ground and POS transactions',
      is_active: true,
    },
    {
      name: 'Credit Card',
      code: 'CREDIT_CARD',
      description: 'Payment via credit cards including Visa, Mastercard, and Amex',
      is_active: true,
    },
    {
      name: 'Debit Card',
      code: 'DEBIT_CARD',
      description: 'Payment via debit cards at POS terminals',
      is_active: true,
    },
    // {
    //   name: 'Apple Pay',
    //   code: 'APPLE_PAY',
    //   description: 'Contactless payment using Apple Pay on supported devices',
    //   is_active: true,
    // },
    // {
    //   name: 'Google Pay',
    //   code: 'GOOGLE_PAY',
    //   description: 'Contactless payment using Google Pay at POS and mobile devices',
    //   is_active: true,
    // },
    // {
    //   name: 'Online Wallet',
    //   code: 'WALLET',
    //   description: 'Digital wallet payments through supported wallet providers',
    //   is_active: true,
    // },
    // {
    //   name: 'Loyalty Points',
    //   code: 'LOYALTY',
    //   description:
    //     'Payment using loyalty points or rewards balance redeemed fully or partially during transactions',
    //   is_active: true,
    // },
    {
      name: 'Complimentary',
      code: 'COMPLIMENTARY',
      description:
        'Complimentary tickets attributed to an event partner; totals are zeroed at reservation and checkout',
      is_active: true,
    },
    {
      name: 'Split Payment',
      code: 'SPLIT',
      description: 'Payment via split payment',
      is_active: true,
    },
    {
      name: 'Pay By Link',
      code: 'PAY_BY_LINK',
      description: 'Payment through a generated payment link',
      is_active: true,
    },
    {
      id: 7,
      name: 'External Payment',
      code: 'External',
      description: 'Payment through external distributor',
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

  await prisma.payment_mode.updateMany({
    where: {
      code: {
        notIn: paymentModes.map(pm => pm.code),
      },
    },
    data: {
      is_active: false,
      is_deleted: true,
    },
  });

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
