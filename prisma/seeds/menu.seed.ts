import { menuType, PrismaClient } from '@prisma/client';
import { Menu } from '../../src/types/index';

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
    path: 'admin',
    label: 'Admin',
    icon: 'admin',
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
        path: '/users',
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
        path: '/roles',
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

async function upsertMenuTree(
  menus: Menu[],
  businessUnitRoleId: string,
  parentId: string | null = null,
): Promise<void> {
  for (const menu of menus) {
    const { permissions, children } = menu;

    // Create or update menu
    const persisted = await prisma.menus.upsert({
      where: {
        path_is_deleted: {
          path: menu.path ?? '',
          is_deleted: false,
        },
      },
      update: {
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
      },
      create: {
        path: menu.path ?? '',
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
        menu_type: menu.menu_type ?? menuType.dashboard,
        parent_id: parentId,
      },
    });

    // Attach permissions → business unit role
    await prisma.role_menu_access.upsert({
      where: {
        bussiness_unit_role_id_menu_id_is_deleted: {
          bussiness_unit_role_id: businessUnitRoleId,
          menu_id: persisted.id,
          is_deleted: false,
        },
      },
      update: {
        is_allowed: permissions.is_allowed,
        can_read: permissions.read,
        can_create: permissions.create,
        can_update: permissions.update,
        can_delete: permissions.delete,
      },
      create: {
        bussiness_unit_role_id: businessUnitRoleId,
        menu_id: persisted.id,
        is_allowed: permissions.is_allowed,
        can_read: permissions.read,
        can_create: permissions.create,
        can_update: permissions.update,
        can_delete: permissions.delete,
      },
    });

    // Process children recursively
    if (children?.length) {
      await upsertMenuTree(children, businessUnitRoleId, persisted.id);
    }
  }
}

export async function seedMenus(businessUnitRoleId: string): Promise<void> {
  console.log('📋 Seeding menus...');
  await upsertMenuTree(menuSeed, businessUnitRoleId);
  console.log('✅ Menus seeded successfully.');
}

if (require.main === module) {
  (async () => {
    const buRole = await prisma.business_unit_role_mapper.findFirst();
    if (!buRole) throw new Error('Business Unit Role Mapper must be seeded first.');

    await seedMenus(buRole.id);
  })()
    .then(() => console.log('Menu seeding completed.'))
    .catch(err => {
      console.error('❌ Menu seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}
