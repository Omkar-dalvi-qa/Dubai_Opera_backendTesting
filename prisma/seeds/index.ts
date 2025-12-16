import { prisma } from '../../src/config/prisma';
import { seedOrganization } from './organization.seed';
import { seedRoles, seedSuperAdminRole } from './role.seed';
import { seedUser } from './user.seed';
import { seedMenus } from './menu.seed';
import { seedBusinessUnits } from './businessUnit.seed';
import {
  seedSuperAdminBusinessUnitRoleMapper,
  seedBusinessUnitRoleMapper,
} from './businessUnitRoleMapper.seed';
import { seedCountries, seedCities } from './country.seed';
import { seedLanguages } from './language.seed';
import { seedCurrencies } from './currency.seed';
import { seedTimezone } from './timezone.seed';
import { seedTicketClasses } from './ticketClass.seed';
import { seedTicketTypes } from './ticketType.seed';
import { seedTaxTypes } from './taxType.seed';
import { seedPaymentModes } from './paymentMode.seed';
import { seedSaleChannelTypes } from './saleChannelType.seed';
import { seedSaleChannels } from './saleChannel.seed';
import { seedLocations } from './location.seed';
import { seedSubLocations } from './subLocation.seed';
import { seedTimeSlots } from './timeSlot.seed';
import { seedPriceCards } from './priceCard.seed';
import { seedAddons } from './addon.seed';
import { seedAttributes } from './attribute.seed';
import { seedProducts } from './product.seed';
import { seedExpertises } from './expertise.seed';
import { seedDesignations } from './designation.seed';
import { seedEmploymentTypes } from './employmentType.seed';
import { seedDenominations } from './denomination.seed';
import { seedCategories } from './category.seed';
import { seedCardNetworks } from './cardNetwork.seed';
import { seedBanks } from './bank.seed';
// import { seedPricingRules } from './pricing-rules.seed';

async function runAllSeeds() {
  console.log('🌱 Starting all seeds...\n');

  try {
    await seedLanguages();

    await seedCurrencies();

    await seedCountries();

    await seedCities();

    await seedTimezone();

    await seedTaxTypes();

    await seedCardNetworks();

    await seedBanks();

    await seedPaymentModes();

    await seedSaleChannelTypes();

    await seedSaleChannels();

    await seedAddons();

    await seedAttributes();

    await seedCategories();

    await seedExpertises();

    const dubaiTimeZone = await prisma.timezone.findFirst({
      where: { name: 'Asia/Dubai', is_deleted: false },
      select: { id: true },
    });

    if (!dubaiTimeZone) {
      throw new Error('Required timezone not found. Please run timezone seed first.');
    }

    const areCountry = await prisma.country.findFirst({
      where: { code: 'ARE', is_deleted: false },
    });

    console.log('country=', areCountry);

    const dubaiCity = await prisma.city.findFirst({
      where: {
        name: 'Dubai',
        country_id: areCountry?.id,
        is_deleted: false,
      },
    });

    console.log('city=', dubaiCity);

    // Get USD currency
    const usdCurrency = await prisma.currency.findFirst({
      where: { code: 'AED', is_deleted: false },
    });

    console.log('currency=', usdCurrency);

    if (!areCountry || !dubaiCity || !usdCurrency) {
      throw new Error('Required seed data (ARE country, Dubai city, or AED currency) not found');
    }

    // Seed denominations for UAE
    await seedDenominations(areCountry.id);

    // 1. Create organization
    const organization_id = await seedOrganization(
      areCountry.id,
      dubaiCity.id,
      usdCurrency.id,
      dubaiTimeZone.id,
    );

    await seedTicketClasses(organization_id);

    await seedTicketTypes(organization_id);

    // Seed price cards with classes and ticket types
    await seedPriceCards(organization_id);

    // 2. Create base role (Admin)
    const superadmin_role_id = await seedSuperAdminRole(organization_id);
    const roles_ids = await seedRoles(organization_id);

    // 3. Create user
    await seedUser(organization_id, superadmin_role_id);

    // 3.5. Seed designations and employment types
    await seedDesignations(organization_id);
    await seedEmploymentTypes(organization_id);

    // 4. Create TWO business units

    const business_unit_ids = await seedBusinessUnits(
      organization_id,
      areCountry.id,
      dubaiTimeZone.id,
      [dubaiCity.id],
    );

    // 5. Create locations for business units
    const location_ids = await seedLocations(
      business_unit_ids,
      areCountry.id,
      [dubaiCity.id],
      dubaiTimeZone.id,
    );

    // 6. Create sub-locations for locations
    await seedSubLocations(location_ids);

    // 6.5. Create time slots and mappers
    await seedTimeSlots(business_unit_ids);

    // 6.6. Seed products
    await seedProducts(organization_id, business_unit_ids);

    // 6.7. Seed pricing rules (depends on products, price cards, time slots, sale channels)
    //  await seedPricingRules();

    // 7. Map role → both business units
    await seedBusinessUnitRoleMapper(organization_id, roles_ids, business_unit_ids);

    const superadmin_mapper_id = await seedSuperAdminBusinessUnitRoleMapper(
      organization_id,
      superadmin_role_id,
    );

    // 8. Seed menus
    await seedMenus(superadmin_mapper_id);

    console.log('\n✅ All seeds completed successfully!');
  } catch (error) {
    console.error('❌ Error running seeds:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runAllSeeds();
}
