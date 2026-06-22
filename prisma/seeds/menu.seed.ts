import { Menu, MenuGroup } from '../../src/types/index';
import { prisma } from '../../src/config/prisma';

const menuSeed: MenuGroup[] = [
  // Bookmarks - A separate menu
  {
    name: 'Bookmarks',
    description: '',
    sort_order: 0,
    menus: [
      {
        key: '/',
        label: 'Bookmarks',
        icon: 'Bookmark',
        sort_order: 1,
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
  // Dashboard - A separate menu
  {
    name: 'Dashboard',
    description: '',
    sort_order: 1,
    menus: [
      {
        key: '/dashboard',
        label: 'Dashboard',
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
    ],
  },
  // Entity Management
  {
    name: 'Entity Management',
    description: '',
    sort_order: 2,
    menus: [
      {
        key: '/business-units',
        label: 'Business Units',
        icon: 'Building2',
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
        key: '/locations',
        label: 'Locations',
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
        key: '/sub-locations',
        label: 'Sub Locations',
        icon: 'Building2',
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
        key: '/screens',
        label: 'Screens',
        icon: 'Monitor',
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
        key: '/blocked-types',
        label: 'Blocked Types',
        icon: 'Ban',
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
        key: '/tax-types',
        label: 'Tax Types',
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
  // Product Catalogue
  {
    name: 'Event Catalogue',
    description: '',
    sort_order: 3,
    menus: [
      {
        key: '/products',
        label: 'Events',
        icon: 'Package',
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
        key: '/schedule-swap',
        label: 'Schedule Swap',
        icon: 'Package',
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
        key: '/event-series',
        label: 'Event Series',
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
        key: '/event-season',
        label: 'Event Seasons',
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
        key: '/content-templates',
        label: 'Content Templates',
        icon: 'Building2',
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
        key: '/categories',
        label: 'Categories',
        icon: 'Folder',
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
        key: '/addons',
        label: 'Addons',
        icon: 'PlusCircle',
        sort_order: 3,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      // {
      //   key: '/attributes',
      //   label: 'Attributes',
      //   icon: 'Tag',
      //   sort_order: 4,
      //   permissions: {
      //     is_allowed: true,
      //     read: true,
      //     create: true,
      //     update: true,
      //     delete: true,
      //   },
      // },
      {
        key: '/cast-and-crew',
        label: 'Cast & Crew',
        icon: 'Users',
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
        key: '/event-partners',
        label: 'Event Partners',
        icon: 'Users',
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
        key: '/event-presenters',
        label: 'Event Presenters',
        icon: 'Users',
        sort_order: 7,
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
  // {
  //   name: 'Courses',
  //   description: '',
  //   sort_order: 4,
  //   menus: [
  //     {
  //       key: '/schedule-template',
  //       label: 'Schedule Template',
  //       icon: 'Building2',
  //       sort_order: 1,
  //       permissions: {
  //         is_allowed: true,
  //         read: true,
  //         create: true,
  //         update: true,
  //         delete: true,
  //       },
  //     },
  //     {
  //       key: '/roaster-v1',
  //       label: 'Roaster',
  //       icon: 'Building2',
  //       sort_order: 2,
  //       permissions: {
  //         is_allowed: true,
  //         read: true,
  //         create: true,
  //         update: true,
  //         delete: true,
  //       },
  //     },
  //   ],
  // },
  // Ticketing
  {
    name: 'Ticketing',
    description: '',
    sort_order: 5,
    menus: [
      {
        key: '/ticket-classes',
        label: 'Ticket Classes',
        icon: 'Receipt',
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
        key: '/ticket-types',
        label: 'Ticket Types',
        icon: 'Ticket',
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
        key: '/price-cards',
        label: 'Price Cards',
        icon: 'Ticket',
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
        key: '/pricing-rule-templates',
        label: 'Pricing Rules',
        icon: 'Settings',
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
  // Scheduling
  {
    name: 'Scheduling',
    description: '',
    sort_order: 6,
    menus: [
      {
        key: '/time-slots',
        label: 'Time Slots',
        icon: 'Clock',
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
        key: '/scheduler',
        label: 'Scheduler',
        icon: 'Calendar',
        sort_order: 2,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      // {
      //   key: '/event-scheduler',
      //   label: 'Event Scheduler',
      //   icon: 'Calendar',
      //   sort_order: 2,
      //   permissions: {
      //     is_allowed: true,
      //     read: true,
      //     create: true,
      //     update: true,
      //     delete: true,
      //   },
      // },
      {
        key: '/event-scheduler-v1',
        label: 'Event Scheduler',
        icon: 'Calendar',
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
  // Vouchers & Promotions
  {
    name: 'Vouchers & Promotions',
    description: '',
    sort_order: 7,
    menus: [
      {
        key: '/vouchers',
        label: 'Voucher',
        icon: 'Ticket',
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
        key: '/banks',
        label: 'Banks',
        icon: 'Banknote',
        sort_order: 1,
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
  // Sales Channel / Aggregators
  {
    name: 'Distribution',
    description: '',
    sort_order: 8,
    menus: [
      {
        key: '/sales-channel',
        label: 'Sales Channels',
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
        key: '/distributors',
        label: 'External Distributors',
        icon: 'Network',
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
  // Terminals & Devices
  {
    name: 'Terminals & Devices',
    description: '',
    sort_order: 9,
    menus: [
      {
        key: '/terminals',
        label: 'Terminals',
        icon: 'Computer',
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
        key: '/devices',
        label: 'Devices',
        icon: 'Monitor',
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
  // Reporting
  {
    name: 'Reporting',
    description: '',
    sort_order: 10,
    menus: [
      {
        key: '/sales-summary',
        label: 'Sales Summary',
        icon: 'FileText',
        sort_order: 1,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      // {
      //   key: '/transaction-report',
      //   label: 'Transaction Report',
      //   icon: 'FileText',
      //   sort_order: 2,
      //   permissions: {
      //     is_allowed: true,
      //     read: true,
      //     create: true,
      //     update: true,
      //     delete: true,
      //   },
      // },
      {
        key: '/transaction-report-opera',
        label: 'All Transactions',
        icon: 'FileText',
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
        key: '/transaction-report-success',
        label: 'Successful Transactions',
        icon: 'FileText',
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
        key: '/transaction-report-refund',
        label: 'Refunded Transactions',
        icon: 'FileText',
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
        key: '/transaction-report-event',
        label: 'Event Transactions',
        icon: 'FileText',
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
        key: '/ticket-sold-today',
        label: 'Tickets Sold Today',
        icon: 'FileText',
        sort_order: 7,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        key: '/transaction-report-distributor',
        label: 'Distributor Transactions',
        icon: 'FileText',
        sort_order: 8,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        key: '/hold-session-report',
        label: 'Hold Session Report',
        icon: 'FileText',
        sort_order: 9,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        key: '/bank-report',
        label: 'Bank Report',
        icon: 'FileText',
        sort_order: 10,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        key: '/det-report',
        label: 'DET Report',
        icon: 'FileText',
        sort_order: 11,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
      },
      {
        key: '/det-logs',
        label: 'DET Logs',
        icon: 'FileText',
        sort_order: 12,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      {
        key: '/voucher-report',
        label: 'Voucher Report',
        icon: 'FileText',
        sort_order: 13,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      {
        key: '/occupancy-report',
        label: 'Occupancy Report',
        icon: 'FileText',
        sort_order: 14,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      // {
      //   key: '/refund-report',
      //   label: 'Refund Report',
      //   icon: 'FileText',
      //   sort_order: 15,
      //   permissions: {
      //     is_allowed: true,
      //     read: true,
      //     create: false,
      //     update: false,
      //     delete: false,
      //   },
      // },
      {
        key: '/giftcard-buy-report',
        label: 'Giftcard Buy Report',
        icon: 'FileText',
        sort_order: 16,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      {
        key: '/giftcard-redeem-report',
        label: 'Giftcard Redeem Report',
        icon: 'FileText',
        sort_order: 17,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      {
        key: '/addon-report',
        label: 'Addon Report',
        icon: 'FileText',
        sort_order: 18,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      {
        key: '/reservations',
        label: 'Reservations',
        icon: 'FileText',
        sort_order: 18,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
      {
        key: '/sales-performance-report',
        label: 'Sales Performance Report',
        icon: 'FileText',
        sort_order: 18,
        permissions: {
          is_allowed: true,
          read: true,
          create: false,
          update: false,
          delete: false,
        },
      },
    ],
  },
  // Localisation
  {
    name: 'Localisation',
    description: '',
    sort_order: 11,
    menus: [
      {
        key: '/currencies',
        label: 'Currencies',
        icon: 'DollarSign',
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
        key: '/languages',
        label: 'Languages',
        icon: 'Globe',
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
        key: '/countries',
        label: 'Countries',
        icon: 'Map',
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
        key: '/cities',
        label: 'Cities',
        icon: 'Building2',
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
  // Masters
  {
    name: 'Masters',
    description: '',
    sort_order: 12,
    menus: [
      {
        key: '/designations',
        label: 'Designations',
        icon: 'User',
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
        key: '/employment-types',
        label: 'Employment Types',
        icon: 'User',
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
        key: '/expertise',
        label: 'Expertise',
        icon: 'Brain',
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
        key: '/image-sets',
        label: 'Image Sets',
        icon: 'Images',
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
  // Support & Tickets
  // {
  //   name: 'Support & Tickets',
  //   description: '',
  //   sort_order: 13,
  //   menus: [
  //     {
  //       key: '/tickets',
  //       label: 'Tickets',
  //       icon: 'Ticket',
  //       sort_order: 1,
  //       permissions: {
  //         is_allowed: true,
  //         read: true,
  //         create: true,
  //         update: true,
  //         delete: true,
  //       },
  //     },
  //   ],
  // },
  // System Administration
  {
    name: 'System Administration',
    description: '',
    sort_order: 14,
    menus: [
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
      // {
      //   key: '/print-format-builder',
      //   label: 'Print Format Builder',
      //   icon: 'Printer',
      //   sort_order: 3,
      //   permissions: {
      //     is_allowed: true,
      //     read: true,
      //     create: true,
      //     update: true,
      //     delete: true,
      //   },
      // },
    ],
  },
  // Organization
  {
    name: 'Organization',
    description: '',
    sort_order: 15,
    menus: [
      {
        key: '/settings',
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
    ],
  },
];

async function syncMenuTree(menuGroups: MenuGroup[], businessUnitRoleId: number) {
  console.log('Syncing menu tree...', businessUnitRoleId);

  // 1) Flatten incoming seed keys from all menu groups
  const seedkeys = new Set<string>();

  for (const group of menuGroups) {
    for (const menu of group.menus) {
      if (menu.key) {
        seedkeys.add(menu.key);
      }
    }
  }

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

    console.log('Deleted menus:', menuIds.length);
  }

  // 4) Now upsert menu groups and their menus
  for (const group of menuGroups) {
    // Find or create menu group
    let menuGroup = await prisma.menu_group.findFirst({
      where: {
        name: group.name,
        is_deleted: false,
      },
    });

    if (!menuGroup) {
      menuGroup = await prisma.menu_group.create({
        data: {
          name: group.name,
          description: group.description,
          sort_order: group.sort_order,
        },
      });
    } else {
      menuGroup = await prisma.menu_group.update({
        where: { id: menuGroup.id },
        data: {
          description: group.description,
          is_active: true,
          is_deleted: false,
          sort_order: group.sort_order,
        },
      });
    }

    // Upsert menus for this group (flat structure, no children)
    await upsertMenus(group.menus, businessUnitRoleId, menuGroup.id);
  }
}

async function upsertMenus(
  menus: Menu[],
  businessUnitRoleId: number,
  menuGroupId: number,
): Promise<void> {
  for (const menu of menus) {
    const { permissions } = menu;

    // Create or update menu
    const existingMenu = await prisma.menus.findFirst({
      where: {
        path: menu.key ?? '',
        is_deleted: false,
        is_active: true,
      },
    });

    const persisted = existingMenu
      ? await prisma.menus.update({
        where: { id: existingMenu.id },
        data: {
          label: menu.label,
          icon: menu.icon,
          sort_order: menu.sort_order,
          parent_id: null,
          menu_group_id: menuGroupId,
          is_active: true,
          is_deleted: false,
        },
      })
      : await prisma.menus.create({
        data: {
          path: menu.key ?? '',
          label: menu.label,
          icon: menu.icon,
          sort_order: menu.sort_order,
          parent_id: null,
          menu_group_id: menuGroupId,
        },
      });

    // Attach permissions → business unit role
    const existingRoleAccess = await prisma.role_menu_access.findFirst({
      where: {
        bussiness_unit_role_id: businessUnitRoleId,
        menu_id: persisted.id,
        is_deleted: false,
        is_active: true,
      },
    });

    if (existingRoleAccess) {
      await prisma.role_menu_access.update({
        where: { id: existingRoleAccess.id },
        data: {
          is_allowed: permissions.is_allowed,
          can_read: permissions.read,
          can_create: permissions.create,
          can_update: permissions.update,
          can_delete: permissions.delete,
          is_active: true,
          is_deleted: false,
        },
      });
    } else {
      await prisma.role_menu_access.create({
        data: {
          bussiness_unit_role_id: businessUnitRoleId,
          menu_id: persisted.id,
          is_allowed: permissions.is_allowed,
          can_read: permissions.read,
          can_create: permissions.create,
          can_update: permissions.update,
          can_delete: permissions.delete,
        },
      });
    }
  }
}

export async function seedMenus(businessUnitRoleId: number): Promise<void> {
  console.log('📋 Seeding menus...');
  await syncMenuTree(menuSeed, businessUnitRoleId);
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
