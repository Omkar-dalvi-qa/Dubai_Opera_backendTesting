import { menuType, PrismaClient } from '@prisma/client';

import { Menu } from '../../src/types/index';
import { RolePayload } from '../../src/modules/dashboard/roles/roles.types';

const prisma = new PrismaClient();

const menuSeed: Menu[] = [
  {
    path: '/',
    label: 'Dashboard',
    icon: 'dashboard',
    sort_order: 1,
    permissions: {
      is_allowed: true,
      read: true,
      create: true,
      update: true,
      delete: true,
    },
  },
  {
    path: 'masters',
    label: 'Masters',
    icon: 'master',
    sort_order: 2,
    permissions: {
      is_allowed: true,
      read: true,
      create: true,
      update: true,
      delete: true,
    },
    children: [
      {
        path: '/organization',
        label: 'Organizations',
        icon: 'organization',
        sort_order: 1,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/business-unit',
        label: 'Business Units',
        icon: 'business-unit',
        sort_order: 4,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/location',
        label: 'Locations',
        icon: 'location',
        sort_order: 5,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/country',
        label: 'Countries',
        icon: 'country',
        sort_order: 2,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/city',
        label: 'Cities',
        icon: 'city',
        sort_order: 3,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/tax-type',
        label: 'Tax Types',
        icon: 'tax-type',
        sort_order: 6,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/ticket-class',
        label: 'Ticket Classes',
        icon: 'ticket-class',
        sort_order: 6,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: '/ticket-type',
        label: 'Ticket Types',
        icon: 'ticket-type',
        sort_order: 6,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
    ],
  },
  {
    path: 'admin',
    label: 'Admin',
    icon: 'admin',
    sort_order: 3,
    permissions: {
      is_allowed: true,
      read: true,
      create: true,
      update: true,
      delete: true,
    },
    children: [
      {
        path: 'users',
        label: 'Users',
        icon: 'user',
        sort_order: 1,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        path: 'roles',
        label: 'Roles',
        icon: 'role',
        sort_order: 2,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
    ],
  },
];

const roles: RolePayload[] = [
  {
    name: 'Superadmin',
    description: 'Super Admin',
    is_active: true,
  },
];

const SUPERADMIN_ROLE_NAME = 'Superadmin';

async function upsertMenuTree(
  menus: Menu[],
  roleId: string,
  parentId: string | null = null,
): Promise<void> {
  for (const menu of menus) {
    const { permissions, children } = menu;

    if (!menu.path) {
      throw new Error(`Menu entry with label "${menu.label}" must have a non-empty path.`);
    }

    const persistedMenu = await prisma.menus.upsert({
      where: {
        path_is_deleted: {
          path: menu.path,
          is_deleted: false,
        },
      },
      update: {
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
        menu_type: menu.menu_type ?? menuType.dashboard,
        parent_id: parentId,
        is_active: true,
      },
      create: {
        path: menu.path,
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
        menu_type: menu.menu_type ?? menuType.dashboard,
        parent_id: parentId,
        is_active: true,
      },
    });

    await prisma.role_menu_access.upsert({
      where: {
        role_id_menu_id_is_deleted: {
          role_id: roleId,
          menu_id: persistedMenu.id,
          is_deleted: false,
        },
      },
      update: {
        is_allowed: permissions.is_allowed,
        can_read: permissions.read,
        can_create: permissions.create,
        can_update: permissions.update,
        can_delete: permissions.delete,
        is_active: true,
      },
      create: {
        role_id: roleId,
        menu_id: persistedMenu.id,
        is_allowed: permissions.is_allowed,
        can_read: permissions.read,
        can_create: permissions.create,
        can_update: permissions.update,
        can_delete: permissions.delete,
        is_active: true,
      },
    });

    if (children?.length) {
      await upsertMenuTree(children, roleId, persistedMenu.id);
    }
  }
}

export async function seedMenus(): Promise<void> {
  const superadminPayload = roles.find(role => role.name === SUPERADMIN_ROLE_NAME);

  if (!superadminPayload) {
    throw new Error('Superadmin role payload is not defined.');
  }

  const existingSuperadminRole = await prisma.roles.findFirst({
    where: {
      name: SUPERADMIN_ROLE_NAME,
      is_deleted: false,
    },
  });

  const superadminRole = await prisma.roles.upsert({
    where: { id: existingSuperadminRole?.id ?? '' },
    update: {
      description: superadminPayload.description ?? null,
      is_active: superadminPayload.is_active ?? true,
      organization_id: superadminPayload.organization_id ?? null,
    },
    create: {
      name: superadminPayload.name,
      description: superadminPayload.description ?? null,
      is_active: superadminPayload.is_active ?? true,
      organization_id: superadminPayload.organization_id ?? null,
    },
  });

  await upsertMenuTree(menuSeed, superadminRole.id, null);
}

if (require.main === module) {
  seedMenus()
    .then(() => {
      console.log('Menu seeding completed successfully.');
    })
    .catch(error => {
      console.error('Menu seeding failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
