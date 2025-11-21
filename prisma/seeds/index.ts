// import { PrismaClient } from '@prisma/client';
import { prisma } from '../../src/config/prisma';
// import { seedOrganization } from './organization.seed';
// import { seedRole } from './role.seed';
// import { seedUser } from './user.seed';
// import { seedMenus } from './menu.seed';
// // import { seedBusinessUnits } from './businessUnit.seed';
// import { seedBusinessUnitRoleMapper } from './businessUnitRoleMapper.seed';
import { seedCountries } from './country.seed';

// const prisma = new PrismaClient();

async function runAllSeeds() {
  console.log('🌱 Starting all seeds...\n');

  try {
    // 1. Create organization
    // const organization_id = await seedOrganization();

    // // 2. Create base role (Admin)
    // const role_id = await seedRole(organization_id);

    // // 3. Create user
    // await seedUser(organization_id, role_id);

    // // 4. Create TWO business units
    // // const business_unit_ids = await seedBusinessUnits(organization_id);

    // // 5. Map role → both business units
    // // const mapperIds = await seedBusinessUnitRoleMapper(organization_id, role_id, business_unit_ids);
    // const mapperId = await seedBusinessUnitRoleMapper(organization_id, role_id);

    // // 6. Seed menus for EACH business-unit-role mapper
    // // for (const mapperId of mapperIds) {
    // //   await seedMenus(mapperId);
    // // }

    // await seedMenus(mapperId);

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
