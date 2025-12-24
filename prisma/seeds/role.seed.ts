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
    name: 'Client Admin',
    description:
      'Emaar client administrator responsible for managing venues, events, users, and configurations within assigned properties',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Event Manager',
    description:
      'Responsible for creating, managing, and overseeing end-to-end event execution on the Nuvio platform',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Operations Manager',
    description:
      'Manages on-ground operations including staff coordination, schedules, and operational readiness during events',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'POS Supervisor',
    description:
      'Supervises POS users, monitors transactions, handles overrides, refunds, and end-of-day reconciliation',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'POS User',
    description:
      'Handles ticket sales, add-ons, and customer transactions through POS systems during events',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Finance & Reporting',
    description:
      'Access to financial reports, settlements, revenue summaries, and audit-related data',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Support & Helpdesk',
    description:
      'Provides operational support, issue resolution, and system assistance during live events',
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
