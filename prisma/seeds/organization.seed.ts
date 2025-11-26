import { prisma } from '../../src/config/prisma';

export async function seedOrganization(
  country_id: string,
  city_id: string,
  currency_id: string,
): Promise<string> {
  console.log('🏢 Seeding organization...');

  const timezone = await prisma.timezone.findFirst({
    where: { name: 'UTC', is_deleted: false },
    select: { id: true },
  });

  if (!timezone) {
    throw new Error('Required timezone not found. Please run timezone seed first.');
  }

  const org = await prisma.organization.upsert({
    where: { code: 'ORG-001' },
    update: {
      name: 'Default Organization',
      is_active: true,
      country_id,
      city_id,
      currency_id,
      timezone_id: timezone.id,
      phone_primary: '+1000000000',
      email_primary: 'default@organization.com',
      address_line1: '123 Main St',
    },
    create: {
      name: 'Default Organization',
      code: 'ORG-001',
      currency_id,
      country_id,
      city_id,
      timezone_id: timezone.id,
      phone_primary: '+1000000000',
      email_primary: 'default@organization.com',
      address_line1: '123 Main St',
      is_active: true,
    },
  });

  console.log(`✅ Organization seeded: ${org.name}`);
  return org.id;
}

if (require.main === module) {
  (async () => {
    try {
      // Get USA country and New York city for organization
      const usaCountry = await prisma.country.findFirst({
        where: { code: 'USA', is_deleted: false },
      });

      const newYorkCity = await prisma.city.findFirst({
        where: {
          name: 'New York',
          country_id: usaCountry?.id,
          is_deleted: false,
        },
      });

      // Get USD currency
      const usdCurrency = await prisma.currency.findFirst({
        where: { code: 'USD', is_deleted: false },
      });

      if (!usaCountry || !newYorkCity || !usdCurrency) {
        throw new Error(
          'Required seed data (USA country, New York city, or USD currency) not found. Please run country and city seeds first.',
        );
      }

      await seedOrganization(usaCountry.id, newYorkCity.id, usdCurrency.id);
      console.log('Organization seeding completed.');
    } catch (err) {
      console.error('Organization seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
