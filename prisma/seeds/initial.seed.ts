import { prisma } from '../../src/config/prisma';
import { seedOrganization } from './organization.seed';
import { seedSuperAdminRole } from './role.seed';
import { seedSuperAdminBusinessUnitRoleMapper } from './businessUnitRoleMapper.seed';
import { seedMenus } from './menu.seed';
import { seedUser } from './user.seed';
import { seedLanguages } from './language.seed';
import { seedTimezone } from './timezone.seed';
import { seedCurrencies } from './currency.seed';
import { seedCountries, seedCities } from './country.seed';
import { seedPaymentModes } from './paymentMode.seed';

async function main() {
  console.log('🌱 Starting Initial Seeding (Minimal Strategy)...');

  try {
    // 1. Seed Minimal Lookup Data (Required for Organization)
    console.log('🌍 Seeding Minimal Lookup Data...');
    // seed currencies
    await seedCurrencies();
    // // seed countries
    await seedCountries();
    // // seed cities
    await seedCities();

    // seed timezones
    await seedTimezone();

    // seed languages
    await seedLanguages();

    await seedPaymentModes();

    // 2. Seed Organization
    console.log('🏢 Seeding Organization...');
    const organizationId = await seedOrganization();

    // 3. Seed Super Admin Role
    console.log('👑 Seeding Role...');
    const roleId = await seedSuperAdminRole(organizationId);

    // 4. Seed Business Unit Role Mapper (Link Role for Access)
    console.log('🔗 Seeding Role Mapper...');
    const buRoleMapperId = await seedSuperAdminBusinessUnitRoleMapper(organizationId, roleId);

    // 5. Seed Menus
    console.log('📋 Seeding All Menus...');
    await seedMenus(buRoleMapperId);

    // 6. Seed Super Admin User
    console.log('👤 Seeding User...');
    await seedUser(organizationId, roleId, true);

    console.log('✅ Initial Seeding Completed Successfully!');
  } catch (error) {
    console.error('❌ Initial Seeding Failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main();
}
