import { prisma } from '../../src/config/prisma';

const defaultCardNetworks = [
    'Visa',
    'Mastercard',
    'American Express',
    'RuPay',
    'Discover',
    'Diners Club',
];

export async function seedCardNetworks(): Promise<void> {
    console.log('🎯 Seeding Card Networks...');

    let created = 0;
    let skipped = 0;

    for (const name of defaultCardNetworks) {
        const existing = await prisma.card_networks.findFirst({ where: { name } });
        if (existing) {
            skipped++;
            continue;
        }
        await prisma.card_networks.create({ data: { name } });
        created++;
    }

    console.log(`✅ Card Networks seeded (created: ${created}, skipped: ${skipped})`);
}

if (require.main === module) {
    (async () => {
        try {
            await seedCardNetworks();
        } catch (error) {
            console.error('❌ Error seeding card networks:', error);
            process.exit(1);
        } finally {
            await prisma.$disconnect();
        }
    })();
}
