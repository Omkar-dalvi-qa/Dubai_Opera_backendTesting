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
import { seedSaleChannels } from './saleChannel.seed';
// import { seedSaleChannels } from './saleChannel.seed';
import { seedLocations } from './location.seed';
import { seedSubLocations } from './subLocation.seed';
import { seedPriceCards } from './priceCard.seed';
import { seedAddons } from './addon.seed';
import { seedAttributes } from './attribute.seed';
// import { seedProducts } from './product.seed';
// import { seedCourses } from './course.seed';
import { seedExpertises } from './expertise.seed';
import { seedDesignations } from './designation.seed';
import { seedEmploymentTypes } from './employmentType.seed';
import { seedGenders } from './gender.seed';
import { seedDenominations } from './denomination.seed';
import { seedCategories } from './category.seed';
import { seedCardNetworks } from './cardNetwork.seed';
import { seedBanks } from './bank.seed';
import { seedTimeSlots } from './timeSlot.seed';
import { seedPrintFormatBuilder } from './printFormatBuilder.seed';
import { seedEvents } from './event.seed';
// import { seedImageSets } from './image-set.seed';
// import { seedPricingRules } from './pricing-rules.seed';

async function runAllSeeds() {
  console.log('🌱 Starting all seeds...\n');

  try {
    await seedLanguages();
    // console.log('done===>languages');

    await seedCurrencies();
    // console.log('done===>currencies');

    // await seedImageSets();
    // console.log('done===>image sets');

    await seedCountries();
    // console.log('done===>countries');
    await seedCities();
    // console.log('done===>cities');
    await seedTimezone();
    // console.log('done===>timezones');
    await seedTaxTypes();
    // console.log('done===>tax types');
    await seedCardNetworks();
    // console.log('done===>card networks');
    await seedBanks();
    // console.log('done===>banks');
    await seedPaymentModes();
    // console.log('done===>payment modes');
    await seedSaleChannels();
    // console.log('done===>sale channels');
    // await seedSaleChannels();

    await seedAddons();
    // console.log('done===>addons');
    await seedAttributes();
    // console.log('done===>attributes');
    await seedCategories();
    // console.log('done===>categories');
    await seedExpertises();
    // console.log('done===>expertises');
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

    // console.log('country=', areCountry);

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
    // console.log('done===>denominations');

    // 1. Create organization
    const organization_id = await seedOrganization(
      areCountry.id,
      dubaiCity.id,
      usdCurrency.id,
      dubaiTimeZone.id,
    );
    // console.log('done===>organization');

    // 2. Create business units (required for price cards)
    const business_unit_ids = await seedBusinessUnits(
      organization_id,
      areCountry.id,
      dubaiTimeZone.id,
      [dubaiCity.id],
    );
    // console.log('done===>business units');

    await seedTicketClasses(organization_id);
    // console.log('done===>ticket classes');
    await seedTicketTypes(organization_id);
    // console.log('done===>ticket types');
    // Seed price cards with classes and ticket types
    await seedPriceCards(organization_id);
    // console.log('done===>price cards');
    // 3. Create base role (Admin)
    const superadmin_role_id = await seedSuperAdminRole(organization_id);
    const roles_ids = await seedRoles(organization_id);
    // console.log('done===>roles');
    // 4. Create user
    await seedUser(organization_id, superadmin_role_id);
    // await seedInstructors(organization_id, superadmin_role_id);
    // await seedCourses(organization_id);
    // console.log('done===>user');
    // 4.5. Seed designations and employment types
    await seedDesignations(organization_id);
    await seedEmploymentTypes(organization_id);
    // console.log('done===>employment types');
    // 4.6. Seed genders
    await seedGenders(organization_id);
    // console.log('done===>genders');
    // 5. Create locations for business units
    const location_ids = await seedLocations(
      business_unit_ids,
      areCountry.id,
      [dubaiCity.id],
      dubaiTimeZone.id,
    );
    // console.log('done===>locations');
    // 6. Create sub-locations for locations
    await seedSubLocations(location_ids);
    // console.log('done===>sub locations');
    // 6.5. Create time slots and mappers
    await seedTimeSlots(organization_id);
    // console.log('done===>time slots');
    // 6.6. Seed products
    // await seedProducts(organization_id, business_unit_ids);
    // console.log('done===>products');
    await seedEvents(organization_id);
    // 6.7. Seed pricing rules (depends on products, price cards, time slots, sale channels)
    //  await seedPricingRules();

    // 7. Map role → both business units
    await seedBusinessUnitRoleMapper(organization_id, roles_ids, business_unit_ids);
    // console.log('done===>business unit role mapper');
    const superadmin_mapper_id = await seedSuperAdminBusinessUnitRoleMapper(
      organization_id,
      superadmin_role_id,
    );
    // console.log('done===>superadmin business unit role mapper');
    // 8. Seed menus
    await seedMenus(superadmin_mapper_id);
    await seedPrintFormatBuilder(organization_id, business_unit_ids);
    // console.log('done===>menus');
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
