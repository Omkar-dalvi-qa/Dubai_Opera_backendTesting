// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();
import { prisma } from '../../src/config/prisma';


export async function seedOrganization(): Promise<string> {
  console.log('🏢 Seeding organization...');

  const org = await prisma.organization.upsert({
    where: { code: 'ORG-001' },
    update: {
      name: 'Default Organization',
      is_active: true,
    },
    create: {
      name: 'Default Organization',
      code: 'ORG-001',
      base_currency: 'USD',
      timezone: 'UTC',
      phone_primary: '+1000000000',
      is_active: true,
    },
  });

  console.log(`✅ Organization seeded: ${org.name}`);
  return org.id;
}

if (require.main === module) {
  seedOrganization()
    .then(() => console.log('Organization seeding completed.'))
    .catch(err => {
      console.error('Organization seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}
