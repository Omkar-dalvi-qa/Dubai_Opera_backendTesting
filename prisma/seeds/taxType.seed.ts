import { prisma } from '../../src/config/prisma';

export async function seedTaxTypes(): Promise<void> {
    console.log('💰 Seeding tax types...');

    const taxTypes = [
        {
            name: 'Value Added Tax',
            code: 'VAT',
            description: 'Standard Value Added Tax applied to goods and services',
            value: 15.0,
            type: 'PERCENTAGE',
            is_active: true,
        },
        {
            name: 'Goods and Services Tax',
            code: 'GST',
            description: 'Comprehensive indirect tax on supply of goods and services',
            value: 18.0,
            type: 'PERCENTAGE',
            is_active: true,
        },
        {
            name: 'Sales Tax',
            code: 'ST',
            description: 'Tax imposed on the sale of goods and services',
            value: 10.0,
            type: 'PERCENTAGE',
            is_active: true,
        },
        {
            name: 'Service Tax',
            code: 'SVC',
            description: 'Tax levied on services provided',
            value: 5.0,
            type: 'PERCENTAGE',
            is_active: true,
        },
        {
            name: 'Fixed Processing Fee',
            code: 'FPF',
            description: 'Fixed fee charged for processing transactions',
            value: 25.0,
            type: 'FIXED',
            is_active: true,
        },
    ];

    for (const taxType of taxTypes) {
        const created = await prisma.tax_type.upsert({
            where: {
                name_code_is_deleted: {
                    name: taxType.name,
                    code: taxType.code || '',
                    is_deleted: false,
                },
            },
            update: {
                description: taxType.description,
                value: taxType.value,
                type: taxType.type as any,
                is_active: taxType.is_active,
            },
            create: {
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
