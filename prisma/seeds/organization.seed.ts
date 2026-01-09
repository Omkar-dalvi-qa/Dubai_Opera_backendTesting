import { prisma } from '../../src/config/prisma';

export async function seedOrganization(
  country_id: number,
  city_id: number,
  currency_id: number,
  timezone_id: number,
): Promise<number> {
  console.log('🏢 Seeding organization...');

  const organization = {
    name: 'Default Organization',
    description: 'Primary system organization for Nuvio Events',
    logo_url: null,
    code: 'ORG-DEF',
    country_id,
    city_id,
    currency_id,
    timezone_id,
    phone_primary: '971500000001',
    phone_country_code: "+91",
    email_primary: 'info@defaultorg.com',
    address_line1: 'Downtown Boulevard',
    phone_country_code: '971',
    is_active: true,
  };

  const org = await prisma.organization.upsert({
    where: { code: 'ORG-DEF' },
    update: organization,
    create: organization,
  });

  console.log(`✅ Organization seeded: ${org.name}`);

  // Map organization to VAT tax type
  const vatTaxType = await prisma.tax_type.findFirst({
    where: { code: 'VAT', is_active: true, is_deleted: false },
    select: { id: true, name: true, code: true },
  });

  if (vatTaxType) {
    console.log('  📊 Mapping organization to VAT tax type...');

    const existingMapping = await prisma.organization_tax_type.findFirst({
      where: {
        organization_id: org.id,
        tax_type_id: vatTaxType.id,
      },
    });

    if (!existingMapping) {
      await prisma.organization_tax_type.create({
        data: {
          organization_id: org.id,
          tax_type_id: vatTaxType.id,
          is_active: true,
          is_deleted: false,
        },
      });
      console.log(`  ✅ Mapped tax type: ${vatTaxType.name} (${vatTaxType.code})`);
    } else {
      console.log(`  ℹ️  VAT tax type already mapped to organization`);
    }
  } else {
    console.log('  ⚠️  VAT tax type not found');
  }

  return org.id;
}

if (require.main === module) {
  (async () => {
    try {
      const areCountry = await prisma.country.findFirst({
        where: { code: 'United Arab Emirates', is_deleted: false },
      });

      const dubaiCity = await prisma.city.findFirst({
        where: {
          name: 'Dubai',
          country_id: areCountry?.id,
          is_deleted: false,
        },
      });

      // Get USD currency
      const usdCurrency = await prisma.currency.findFirst({
        where: { code: 'AED', is_deleted: false },
      });

      const dubaiTimeZone = await prisma.timezone.findFirst({
        where: { name: 'Asia/Dubai', is_deleted: false },
        select: { id: true },
      });

      if (!areCountry || !dubaiCity || !usdCurrency || !dubaiTimeZone) {
        throw new Error(
          'Required seed data (ARE country, Dubai city, or AED currency) not found. Please run country and city seeds first.',
        );
      }

      await seedOrganization(areCountry.id, dubaiCity.id, usdCurrency.id, dubaiTimeZone.id);
      console.log('Organization seeding completed.');
    } catch (err) {
      console.error('Organization seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
