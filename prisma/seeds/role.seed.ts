import { prisma } from '../../src/config/prisma';

export async function seedSuperAdminRole(organization_id: number): Promise<number> {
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

const roles = [
  {
    name: 'admin',
    description: 'Admin role with full access',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'user',
    description: 'User role with limited access',
    is_active: true,
    is_deleted: false,
  },
];

export async function seedRoles(organization_id: number) {
  console.log('👑 Seeding Roles...');
  const createdRoles: number[] = [];
  for (const role of roles) {
    const roleData = await prisma.roles.upsert({
      where: {
        name_organization_id_is_deleted: {
          name: role.name,
          organization_id: organization_id,
          is_deleted: false,
        },
      },
      update: {
        description: role.description,
        is_active: role.is_active,
      },
      create: {
        name: role.name,
        description: role.description,
        is_active: role.is_active,
        organization_id: organization_id,
      },
    });

    createdRoles.push(roleData.id);
  }

  console.log('✅ Roles seeded.');
  return createdRoles;
}

if (require.main === module) {
  (async () => {
    const organization = await prisma.organization.findFirst({ where: { code: 'ORG-001' } });
    if (!organization) throw new Error('Organization must be seeded first.');
    await seedSuperAdminRole(organization.id);
    await seedRoles(organization.id);
  })()
    .then(() => console.log('Role seeding completed.'))
    .catch(err => {
      console.error('Role seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}
