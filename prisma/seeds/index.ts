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
import { seedCountries } from './country.seed';
import { seedLanguages } from './language.seed';
import { seedCurrencies } from './currency.seed';

// const prisma = new PrismaClient();

async function runAllSeeds() {
  console.log('🌱 Starting all seeds...\n');

  try {
    // 1. Create organization
    const organization_id = await seedOrganization();

    // 2. Create base role (Admin)
    const superadmin_role_id = await seedSuperAdminRole(organization_id);
    const roles_ids = await seedRoles(organization_id);

    // 3. Create user
    await seedUser(organization_id, superadmin_role_id);

    // 4. Create TWO business units
    const business_unit_ids = await seedBusinessUnits(organization_id);

    // 5. Map role → both business units
    await seedBusinessUnitRoleMapper(organization_id, roles_ids, business_unit_ids);

    const superadmin_mapper_id = await seedSuperAdminBusinessUnitRoleMapper(
      organization_id,
      superadmin_role_id,
    );

    await seedMenus(superadmin_mapper_id);

    await seedLanguages();

    await seedCurrencies();

    await seedCountries();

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
