import { prisma } from '../../src/config/prisma';

export const seedCurrencies = async () => {
  console.log('💰 Seeding Currencies...');

  const currencies = [
    { name: 'US Dollar', code: 'USD', symbol: '$' },
    { name: 'Euro', code: 'EUR', symbol: '€' },
    { name: 'British Pound', code: 'GBP', symbol: '£' },
    { name: 'Japanese Yen', code: 'JPY', symbol: '¥' },
    { name: 'Australian Dollar', code: 'AUD', symbol: 'A$' },
    { name: 'Canadian Dollar', code: 'CAD', symbol: 'C$' },
    { name: 'Swiss Franc', code: 'CHF', symbol: 'CHF' },
    { name: 'Chinese Yuan', code: 'CNY', symbol: '¥' },
    { name: 'Indian Rupee', code: 'INR', symbol: '₹' },
    { name: 'Saudi Riyal', code: 'SAR', symbol: '﷼' },
    { name: 'UAE Dirham', code: 'AED', symbol: 'د.إ' },
    { name: 'Qatari Riyal', code: 'QAR', symbol: '﷼' },
    { name: 'Kuwaiti Dinar', code: 'KWD', symbol: 'د.ك' },
    { name: 'Bahraini Dinar', code: 'BHD', symbol: '.د.ب' },
    { name: 'Omani Rial', code: 'OMR', symbol: '﷼' },
    { name: 'Jordanian Dinar', code: 'JOD', symbol: 'د.ا' },
    { name: 'Lebanese Pound', code: 'LBP', symbol: '£' },
    { name: 'Egyptian Pound', code: 'EGP', symbol: '£' },
    { name: 'Turkish Lira', code: 'TRY', symbol: '₺' },
    { name: 'South African Rand', code: 'ZAR', symbol: 'R' },
    { name: 'Brazilian Real', code: 'BRL', symbol: 'R$' },
    { name: 'Mexican Peso', code: 'MXN', symbol: '$' },
    { name: 'Russian Ruble', code: 'RUB', symbol: '₽' },
    { name: 'South Korean Won', code: 'KRW', symbol: '₩' },
    { name: 'Singapore Dollar', code: 'SGD', symbol: 'S$' },
    { name: 'Hong Kong Dollar', code: 'HKD', symbol: 'HK$' },
    { name: 'New Zealand Dollar', code: 'NZD', symbol: 'NZ$' },
    { name: 'Swedish Krona', code: 'SEK', symbol: 'kr' },
    { name: 'Norwegian Krone', code: 'NOK', symbol: 'kr' },
    { name: 'Danish Krone', code: 'DKK', symbol: 'kr' },
    { name: 'Polish Zloty', code: 'PLN', symbol: 'zł' },
    { name: 'Czech Koruna', code: 'CZK', symbol: 'Kč' },
    { name: 'Hungarian Forint', code: 'HUF', symbol: 'Ft' },
    { name: 'Thai Baht', code: 'THB', symbol: '฿' },
    { name: 'Malaysian Ringgit', code: 'MYR', symbol: 'RM' },
    { name: 'Indonesian Rupiah', code: 'IDR', symbol: 'Rp' },
    { name: 'Philippine Peso', code: 'PHP', symbol: '₱' },
    { name: 'Pakistani Rupee', code: 'PKR', symbol: '₨' },
    { name: 'Bangladeshi Taka', code: 'BDT', symbol: '৳' },
    { name: 'Sri Lankan Rupee', code: 'LKR', symbol: '₨' },
    { name: 'Nepalese Rupee', code: 'NPR', symbol: '₨' },
    { name: 'Iraqi Dinar', code: 'IQD', symbol: 'ع.د' },
    { name: 'Iranian Rial', code: 'IRR', symbol: '﷼' },
    { name: 'Israeli Shekel', code: 'ILS', symbol: '₪' },
    { name: 'New Taiwan Dollar', code: 'TWD', symbol: 'NT$' },
    { name: 'Vietnamese Dong', code: 'VND', symbol: '₫' },
    { name: 'Argentine Peso', code: 'ARS', symbol: '$' },
    { name: 'Chilean Peso', code: 'CLP', symbol: '$' },
    { name: 'Colombian Peso', code: 'COP', symbol: '$' },
    { name: 'Peruvian Sol', code: 'PEN', symbol: 'S/.' },
    { name: 'Nigerian Naira', code: 'NGN', symbol: '₦' },
    { name: 'Kenyan Shilling', code: 'KES', symbol: 'KSh' },
    { name: 'Ethiopian Birr', code: 'ETB', symbol: 'Br' },
    { name: 'Ghanaian Cedi', code: 'GHS', symbol: '₵' },
  ];

  let createdCount = 0;
  let updatedCount = 0;

  for (const currency of currencies) {
    try {
      const existing = await prisma.currency.findUnique({
        where: { code: currency.code },
      });

      if (existing) {
        await prisma.currency.update({
          where: { code: currency.code },
          data: {
            name: currency.name,
            symbol: currency.symbol,
            is_active: true,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        await prisma.currency.create({
          data: {
            name: currency.name,
            code: currency.code,
            symbol: currency.symbol,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
    } catch (error) {
      console.error(`❌ Error seeding currency ${currency.code}:`, error);
    }
  }

  console.log(`✅ Currencies seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`);
};

if (require.main === module) {
  seedCurrencies()
    .then(() => {
      console.log('Currency seeding completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Currency seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}

