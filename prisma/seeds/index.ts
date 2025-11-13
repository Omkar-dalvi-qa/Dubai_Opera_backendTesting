import { PrismaClient } from '@prisma/client';
import { seedOrganization } from './organization.seed';
import { seedRole } from './role.seed';
import { seedUser } from './user.seed';
import { seedMenus } from './menu.seed';

const prisma = new PrismaClient();

async function runAllSeeds() {
  console.log('🌱 Starting all seeds...\n');
  try {
    const organization_id = await seedOrganization();
    const role_id = await seedRole(organization_id);
    await seedUser(organization_id, role_id);
    await seedMenus(role_id);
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
