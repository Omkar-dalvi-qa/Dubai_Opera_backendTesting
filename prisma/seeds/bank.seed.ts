import { prisma } from '../../src/config/prisma';

interface BankData {
  name: string;
  code: string;
  description?: string;
  logo_url?: string;
  bin_ranges: Array<{
    bin_start: string;
    bin_end?: string;
    card_type?: string;
  }>;
  card_networks: string[]; // Card network names
}

const banksData: BankData[] = [
  {
    name: 'State Bank of India',
    code: 'SBI',
    description: 'State Bank of India - Largest public sector bank in India',
    logo_url: 'https://example.com/logos/sbi.png',
    bin_ranges: [
      { bin_start: '400000', bin_end: '400099', card_type: 'DEBIT' },
      { bin_start: '500000', bin_end: '500099', card_type: 'CREDIT' },
      { bin_start: '600000', bin_end: '600099', card_type: 'DEBIT' },
    ],
    card_networks: ['Visa', 'Mastercard', 'RuPay'],
  },
  {
    name: 'HDFC Bank',
    code: 'HDFC',
    description: 'HDFC Bank - Leading private sector bank in India',
    logo_url: 'https://example.com/logos/hdfc.png',
    bin_ranges: [
      { bin_start: '400100', bin_end: '400199', card_type: 'DEBIT' },
      { bin_start: '500100', bin_end: '500199', card_type: 'CREDIT' },
      { bin_start: '600100', bin_end: '600199', card_type: 'DEBIT' },
    ],
    card_networks: ['Visa', 'Mastercard', 'RuPay'],
  },
  {
    name: 'ICICI Bank',
    code: 'ICICI',
    description: 'ICICI Bank - Major private sector bank in India',
    logo_url: 'https://example.com/logos/icici.png',
    bin_ranges: [
      { bin_start: '400200', bin_end: '400299', card_type: 'DEBIT' },
      { bin_start: '500200', bin_end: '500299', card_type: 'CREDIT' },
      { bin_start: '600200', bin_end: '600299', card_type: 'DEBIT' },
    ],
    card_networks: ['Visa', 'Mastercard', 'RuPay'],
  },
  {
    name: 'Axis Bank',
    code: 'AXIS',
    description: 'Axis Bank - Third largest private sector bank in India',
    logo_url: 'https://example.com/logos/axis.png',
    bin_ranges: [
      { bin_start: '400300', bin_end: '400399', card_type: 'DEBIT' },
      { bin_start: '500300', bin_end: '500399', card_type: 'CREDIT' },
      { bin_start: '600300', bin_end: '600399', card_type: 'DEBIT' },
    ],
    card_networks: ['Visa', 'Mastercard', 'RuPay'],
  },
  {
    name: 'Punjab National Bank',
    code: 'PNB',
    description: 'Punjab National Bank - Second largest public sector bank in India',
    logo_url: 'https://example.com/logos/pnb.png',
    bin_ranges: [
      { bin_start: '400400', bin_end: '400499', card_type: 'DEBIT' },
      { bin_start: '500400', bin_end: '500499', card_type: 'CREDIT' },
      { bin_start: '600400', bin_end: '600499', card_type: 'DEBIT' },
    ],
    card_networks: ['Visa', 'Mastercard', 'RuPay'],
  },
];

export async function seedBanks(): Promise<void> {
  console.log('🏦 Seeding Banks...');

  let created = 0;
  let skipped = 0;

  for (const bankData of banksData) {
    // Check if bank already exists
    const existingBank = await prisma.bank.findFirst({
      where: {
        OR: [{ name: bankData.name }, { code: bankData.code }],
        is_deleted: false,
      },
    });

    if (existingBank) {
      console.log(`  ⏭️  Bank already exists: ${bankData.name}`);
      skipped++;
      continue;
    }

    // Get card network IDs
    const cardNetworkIds: number[] = [];
    for (const networkName of bankData.card_networks) {
      const network = await prisma.card_networks.findFirst({
        where: { name: networkName, is_deleted: false },
      });
      if (network) {
        cardNetworkIds.push(network.id);
      } else {
        console.warn(`  ⚠️  Card network not found: ${networkName}`);
      }
    }

    // Create bank with related data
    const bank = await prisma.bank.create({
      data: {
        name: bankData.name,
        code: bankData.code,
        description: bankData.description || null,
        logo_url: bankData.logo_url || null,
        is_active: true,
        is_deleted: false,
      },
    });

    // Create BIN ranges
    for (const binRange of bankData.bin_ranges) {
      await prisma.bank_bin_ranges.create({
        data: {
          bank_id: bank.id,
          bin_start: binRange.bin_start,
          bin_end: binRange.bin_end || null,
          card_type: binRange.card_type || null,
          is_active: true,
          is_deleted: false,
        },
      });
    }

    // Link card networks
    for (const networkId of cardNetworkIds) {
      await prisma.bank_card_networks.create({
        data: {
          bank_id: bank.id,
          card_network_id: networkId,
          is_active: true,
          is_deleted: false,
        },
      });
    }

    console.log(`  ✅ Bank seeded: ${bank.name} (${bank.code})`);
    created++;
  }

  console.log(`✅ Banks seeded (created: ${created}, skipped: ${skipped})`);
}

if (require.main === module) {
  (async () => {
    try {
      await seedBanks();
    } catch (error) {
      console.error('❌ Error seeding banks:', error);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

