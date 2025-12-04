// import { PrismaClient } from '@prisma/client';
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
import { seedSaleChannelTypes } from './saleChannelType.seed';
import { seedSaleChannels } from './saleChannel.seed';
import { seedLocations } from './location.seed';
import { seedSubLocations } from './subLocation.seed';
import { seedTimeSlots } from './timeSlot.seed';
import { seedPriceCards } from './priceCard.seed';
import { seedAddons } from './addon.seed';
import { seedAttributes } from './attribute.seed';

// const prisma = new PrismaClient();

async function runAllSeeds() {
  console.log('🌱 Starting all seeds...\n');

  try {
    await seedLanguages();

    await seedCurrencies();

    await seedCountries();

    await seedCities();

    await seedTimezone();

    await seedTaxTypes();

    await seedSaleChannelTypes();

    await seedSaleChannels();

    // Seed addons (independent of organization)
    await seedAddons();

    // Seed attributes with values (independent of organization)
    await seedAttributes();

    // Get USA country and New York city for organization and business units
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

    const losAngelesCity = await prisma.city.findFirst({
      where: {
        name: 'Los Angeles',
        country_id: usaCountry?.id,
        is_deleted: false,
      },
    });

    // Get USD currency
    const usdCurrency = await prisma.currency.findFirst({
      where: { code: 'USD', is_deleted: false },
    });

    if (!usaCountry || !newYorkCity || !usdCurrency) {
      throw new Error('Required seed data (USA country, New York city, or USD currency) not found');
    }

    // 1. Create organization
    const organization_id = await seedOrganization(usaCountry.id, newYorkCity.id, usdCurrency.id);

    await seedTicketClasses(organization_id);

    await seedTicketTypes(organization_id);

    // Seed price cards with classes and ticket types
    await seedPriceCards(organization_id);

    // 2. Create base role (Admin)
    const superadmin_role_id = await seedSuperAdminRole(organization_id);
    const roles_ids = await seedRoles(organization_id);

    // 3. Create user
    await seedUser(organization_id, superadmin_role_id);

    // 4. Create TWO business units
    if (!losAngelesCity) {
      throw new Error('Los Angeles city not found');
    }
    const business_unit_ids = await seedBusinessUnits(organization_id, usaCountry.id, [
      newYorkCity.id,
      losAngelesCity.id,
    ]);

    // 5. Create locations for business units
    const location_ids = await seedLocations(business_unit_ids, usaCountry.id, [
      newYorkCity.id,
      losAngelesCity.id,
    ]);

    // 6. Create sub-locations for locations
    await seedSubLocations(location_ids);

    // 6.5. Create time slots and mappers
    await seedTimeSlots(business_unit_ids);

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
