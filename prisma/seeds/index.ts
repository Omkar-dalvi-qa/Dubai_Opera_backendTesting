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
// import { seedTicketClasses } from './ticketClass.seed';
// import { seedTicketTypes } from './ticketType.seed';
import { seedTaxTypes } from './taxType.seed';
import { seedPaymentModes } from './paymentMode.seed';
import { seedSaleChannels } from './saleChannel.seed';

// import { seedLocations } from './location.seed';
// import { seedSubLocations } from './subLocation.seed';
// import { seedPriceCards } from './priceCard.seed';
// import { seedAddons } from './addon.seed';
// import { seedAttributes } from './attribute.seed';


// import { seedExpertises } from './expertise.seed';
import { seedDesignations } from './designation.seed';
import { seedEmploymentTypes } from './employmentType.seed';
import { seedGenders } from './gender.seed';
import { seedDenominations } from './denomination.seed';
import { seedCategories } from './category.seed';
import { seedCardNetworks } from './cardNetwork.seed';
import { seedBanks } from './bank.seed';
// import { seedTimeSlots } from './timeSlot.seed';
import { seedPrintFormatBuilder } from './printFormatBuilder.seed';
// import { seedEvents } from './event.seed';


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
    await seedSaleChannels();

    // await seedAddons();
    // await seedAttributes();
    await seedCategories();
    // await seedExpertises();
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

    const dubaiCity = await prisma.city.findFirst({
      where: {
        name: 'Dubai',
        country_id: areCountry?.id,
        is_deleted: false,
      },
    });

    
    const usdCurrency = await prisma.currency.findFirst({
      where: { code: 'AED', is_deleted: false },
    });

    if (!areCountry || !dubaiCity || !usdCurrency) {
      throw new Error('Required seed data (UAE country, Dubai city, or AED currency) not found');
    }

   
    await seedDenominations(areCountry.id);

    
    const organization_id = await seedOrganization(
      areCountry.id,
      dubaiCity.id,
      usdCurrency.id,
      dubaiTimeZone.id,
    );


    const business_unit_ids = await seedBusinessUnits(
      organization_id,
      areCountry.id,
      dubaiTimeZone.id,
      [dubaiCity.id],
    );

    // await seedTicketClasses(organization_id);
    // await seedTicketTypes(organization_id);

    // await seedPriceCards(organization_id);

    const superadmin_role_id = await seedSuperAdminRole(organization_id);
    const roles_ids = await seedRoles(organization_id);

    await seedUser(organization_id, superadmin_role_id);
    // await seedInstructors(organization_id, superadmin_role_id);
    // await seedCourses(organization_id);

    await seedDesignations(organization_id);
    await seedEmploymentTypes(organization_id);

    await seedGenders(organization_id);

    // const location_ids = await seedLocations(
    //   business_unit_ids,
    //   areCountry.id,
    //   [dubaiCity.id],
    //   dubaiTimeZone.id,
    // );

    // await seedSubLocations(location_ids);
    // await seedTimeSlots(organization_id);
    // await seedProducts(organization_id, business_unit_ids);
    // await seedEvents(organization_id);
    // await seedPricingRules();
    await seedBusinessUnitRoleMapper(organization_id, roles_ids, business_unit_ids);
    const superadmin_mapper_id = await seedSuperAdminBusinessUnitRoleMapper(
      organization_id,
      superadmin_role_id,
    );
    await seedMenus(superadmin_mapper_id);
    await seedPrintFormatBuilder(organization_id, business_unit_ids);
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
