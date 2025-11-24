// import { PrismaClient } from '@prisma/client';
import { Menu } from '../../src/types/index';
import { prisma } from '../../src/config/prisma';


const menuSeed: Menu[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: 'Layout',
    sort_order: 1,
    permissions: {
      is_allowed: true,
      read: true,
      create: true,
      update: true,
      delete: true,
    },
    children: [
      {
        key: '/overview',
        label: 'Overview',
        icon: 'LayoutDashboard',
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
        key: '/revenue-summary',
        label: 'Revenue Summary',
        icon: 'DollarSign',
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
        key: '/slot-utilization',
        label: 'Slot Utilization',
        icon: 'CalendarDays',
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
        key: '/booking-summary',
        label: 'Booking Summary',
        icon: 'CalendarCheck',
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
        key: '/communication',
        label: 'Communication',
        icon: 'MessageSquare',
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
        key: '/shift-summary',
        label: 'Shift Summary',
        icon: 'Clock',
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
    key: 'entity',
    label: 'Entity',
    icon: 'Database',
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
        key: '/organizations',
        label: 'Organization',
        icon: 'Building',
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
        key: '/business-units',
        label: 'Business Unit',
        icon: 'Briefcase',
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
        key: '/locations',
        label: 'Location',
        icon: 'MapPin',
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
        key: '/sub-locations',
        label: 'Sub Location',
        icon: 'Map',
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
        key: '/tax-types',
        label: 'Tax Type',
        icon: 'Receipt',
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
        key: '/ticket-types',
        label: 'Ticket Type',
        icon: 'Receipt',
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
        key: '/ticket-classes',
        label: 'Ticket Class',
        icon: 'Receipt',
        sort_order: 5,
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
    key: 'access-control',
    label: 'Access Control',
    icon: 'Shield',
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
        key: '/users',
        label: 'Users',
        icon: 'Users',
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
        key: '/roles',
        label: 'Roles',
        icon: 'UserCog',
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
  {
    key: 'masters',
    label: 'Masters',
    icon: 'Settings',
    sort_order: 4,
    permissions: {
      is_allowed: true,
      read: true,
      create: true,
      update: true,
      delete: true,
    },
    children: [
      {
        key: '/country',
        label: 'Country',
        icon: 'Globe',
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
        key: '/city',
        label: 'City',
        icon: 'Building2',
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
        key: '/languages',
        label: 'Languages',
        icon: 'Globe',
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
        key: '/currencies',
        label: 'Currencies',
        icon: 'Currency',
        sort_order: 4,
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

async function syncMenuTree(
  menuTree: Menu[],
  businessUnitRoleId: string,
) {
  console.log('Syncing menu tree...', businessUnitRoleId);
  // 1) Flatten incoming seed keys
  const seedkeys = new Set<string>();
  const flatten = (menus: Menu[]) => {
    for (const m of menus) {
      seedkeys.add(m.key ?? '');
      if (m.children) flatten(m.children);
    }
  };
  flatten(menuTree);

  // 2) Fetch all active menus from DB
  const existingMenus = await prisma.menus.findMany({
    where: { is_deleted: false },
    select: { id: true, path: true },
  });

  // 3) Soft delete menus that are not in seed
  const menusToDelete = existingMenus.filter(m => !seedkeys.has(m.path));

  if (menusToDelete.length) {
    const menuIds = menusToDelete.map(m => m.id);

    await prisma.menus.updateMany({
      where: { id: { in: menuIds } },
      data: { is_deleted: true, is_active: false },
    });

    await prisma.role_menu_access.updateMany({
      where: { menu_id: { in: menuIds } },
      data: { is_deleted: true, is_active: false },
    });

    console.log("Deleted menus:", menuIds.length);
  }

  // 4) Now upsert the full tree
  await upsertMenuTree(menuTree, businessUnitRoleId, null);
}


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
          path: menu.key ?? '',
          is_deleted: false,
        },
      },
      update: {
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
        parent_id: parentId,
      },
      create: {
        path: menu.key ?? '',
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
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
  // await upsertMenuTree(menuSeed, businessUnitRoleId);
  await syncMenuTree(menuSeed, businessUnitRoleId);
  console.log('✅ Menus seeded successfully.');
}

if (require.main === module) {
  (async () => {
    // const buRole = await prisma.business_unit_role_mapper.findFirst();
    // if (!buRole) throw new Error('Business Unit Role Mapper must be seeded first.');

    // await seedMenus(buRole.id);
  })()
    .then(() => console.log('Menu seeding completed.'))
    .catch(err => {
      console.error('❌ Menu seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}
