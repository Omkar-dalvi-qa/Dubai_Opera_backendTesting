import { prisma } from '../../src/config/prisma';

export async function seedTaxTypes(): Promise<void> {
  console.log('💰 Seeding tax types...');

  const taxTypes = [
    // {
    //   name: 'Value Added Tax',
    //   code: 'TAX-NONE',
    //   description: 'No tax applied',
    //   value: 0,
    //   type: 'PERCENTAGE',
    //   is_active: true,
    // },
    {
      name: 'Standard VAT',
      code: 'TAX-VAT-STD',
      description: 'Standard VAT applied to goods and services',
      value: 5.0,
      type: 'PERCENTAGE',
      is_active: true,
    },
    {
      name: 'Inclusive VAT',
      code: 'TAX-VAT-INCL',
      description: 'Inclusive VAT applied to goods and services',
      value: 5.0,
      type: 'PERCENTAGE',
      is_active: true,
    },
    // {
    //   name: 'CGST',
    //   code: 'TAX-GST-INCL',
    //   description: 'CGST applied to goods and services',
    //   value: 9.0,
    //   type: 'PERCENTAGE',
    //   is_active: true,
    // },
  ];

  for (const taxType of taxTypes) {
    const existing = await prisma.tax_type.findFirst({
      where: {
        name: taxType.name,
        code: taxType.code || null,
        is_deleted: false,
        is_active: true,
      },
    });

    const created = existing
      ? await prisma.tax_type.update({
          where: { id: existing.id },
          data: {
            description: taxType.description,
            value: taxType.value,
            type: taxType.type as any,
            is_active: taxType.is_active,
            is_deleted: false,
          },
        })
      : await prisma.tax_type.create({
          data: {
            name: taxType.name,
            code: taxType.code,
            description: taxType.description,
            value: taxType.value,
            type: taxType.type as any,
            is_active: taxType.is_active,
          },
        });

    console.log(`  ✅ Tax type seeded: ${created.name} (${created.code})`);
  }

  console.log('✅ Tax types seeding completed.');
}

if (require.main === module) {
  (async () => {
    try {
      await seedTaxTypes();
      console.log('Tax types seeding completed.');
    } catch (err) {
      console.error('Tax types seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
