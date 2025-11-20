// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();
import { prisma } from '../../src/config/prisma';

export async function seedRole(organization_id: string): Promise<string> {
  console.log('👑 Seeding Super Admin role...');

  const role = await prisma.roles.upsert({
    where: {
      name_organization_id_is_deleted: {
        name: 'superadmin',
        organization_id,
        is_deleted: false,
      },
    },
    update: {
      description: 'Super Admin role with full access',
      is_active: true,
    },
    create: {
      name: 'superadmin',
      description: 'Super Admin role with full access',
      is_active: true,
      organization_id,
    },
  });

  console.log('✅ Super Admin role seeded.');
  return role.id;
}

if (require.main === module) {
  (async () => {
    const organization = await prisma.organization.findFirst({ where: { code: 'ORG-001' } });
    if (!organization) throw new Error('Organization must be seeded first.');
    await seedRole(organization.id);
  })()
    .then(() => console.log('Role seeding completed.'))
    .catch(err => {
      console.error('Role seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}
