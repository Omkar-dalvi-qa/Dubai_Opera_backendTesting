// import { PrismaClient } from '@prisma/client';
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
        key: '/entity-management',
        label: 'Entity Management',
        icon: 'Building2',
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
            key: '/tax-types',
            label: 'Tax Types',
            icon: 'Receipt',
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
    ],
  },
  // Product Catalogue
  {
    name: 'Product Catalogue',
    description: '',
    sort_order: 3,
    menus: [
      {
        key: '/product-catalogue',
        label: 'Product Catalogue',
        icon: 'Package',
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
            key: '/products',
            label: 'Products',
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
            key: '/categories',
            label: 'Categories',
            icon: 'Folder',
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
            key: '/addons',
            label: 'Addons',
            icon: 'PlusCircle',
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
            key: '/attributes',
            label: 'Attributes',
            icon: 'Tag',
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
    ],
  },
  {
    name: 'Courses',
    description: '',
    sort_order: 4,
    menus: [
      {
        key: '/courses',
        label: 'Courses',
        icon: 'Building2',
        sort_order: 1,
        permissions: {
          is_allowed: true,
          read: true,
          create: true,
          update: true,
          delete: true,
        },
        children: [
          // {
          //   key: '/course-scheduler',
          //   label: 'Course Scheduler',
          //   icon: 'Building2',
          //   sort_order: 1,
          //   permissions: {
          //     is_allowed: true,
          //     read: true,
          //     create: true,
          //     update: true,
          //     delete: true,
          //   },
          // },
          // {
          //   key: '/roaster',
          //   label: 'Roaster',
          //   icon: 'Building2',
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
            key: '/schedule-template',
            label: 'Schedule Template',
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
            key: '/roaster-v1',
            label: 'Roaster',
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
        ],
      },
    ],
  },

  // {
  //   name: 'Customers & Reservations',
  //   description: '',
  //   sort_order: 1,
  //   menus: [
  //     {
  //       key: 'customers',
  //       label: 'Customers',
  //       icon: 'Users',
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
  //       key: 'reservations',
  //       label: 'Reservations',
  //       icon: 'Calendar',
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
  // {
  //   name: 'Tickets & Access',
  //   description: '',
  //   sort_order: 2,
  //   menus: [
  //     {
  //       key: 'tickets',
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
  //       children: [
  //         {
  //           key: '/tickets',
  //           label: 'Tickets',
  //           icon: 'Ticket',
  //           sort_order: 1,
  //           permissions: {
  //             is_allowed: true,
  //             read: true,
  //             create: true,
  //             update: true,
  //             delete: true,
  //           },
  //         },
  //         {
  //           key: '/print-jobs',
  //           label: 'Print Jobs',
  //           icon: 'Printer',
  //           sort_order: 2,
  //           permissions: {
  //             is_allowed: true,
  //             read: true,
  //             create: true,
  //             update: true,
  //             delete: true,
  //           },
  //         },
  //       ],
  //     },
  //     {
  //       key: '/barcode-links',
  //       label: 'Barcode Links',
  //       icon: 'Scan',
  //       sort_order: 2,
  //       permissions: {
  //         is_allowed: true,
  //         read: true,
  //         create: true,
  //         update: true,
  //         delete: true,
  //       },
  //     },
  //     {
  //       key: '/access-codes',
  //       label: 'Access Codes',
  //       icon: 'Key',
  //       sort_order: 3,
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
        key: '/ticketing',
        label: 'Ticketing',
        icon: 'Ticket',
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
    ],
  },
  // Scheduling
  {
    name: 'Scheduling',
    description: '',
    sort_order: 6,
    menus: [
      {
        key: '/scheduling',
        label: 'Scheduling',
        icon: 'Calendar',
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
        ],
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
        key: '/vouchers-promotions',
        label: 'Vouchers & Promotions',
        icon: 'Ticket',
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
        ],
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
        key: '/sales-aggregators',
        label: 'Distribution',
        icon: 'Globe',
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
    ],
  },
  // Terminals & Devices
  {
    name: 'Terminals & Devices',
    description: '',
    sort_order: 9,
    menus: [
      {
        key: '/terminals-devices',
        label: 'Terminals & Devices',
        icon: 'Computer',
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
    ],
  },
  // Shift Management
  // {
  //   name: 'Shift Management',
  //   description: '',
  //   sort_order: 9,
  //   menus: [
  //     {
  //       key: '/shift-master',
  //       label: 'Shift Master',
  //       icon: 'Clock',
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
  //       key: '/shift-mapping',
  //       label: 'Shift Mapping',
  //       icon: 'Calendar',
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
  // Transactions
  // {
  //   name: 'Transactions',
  //   description: '',
  //   sort_order: 10,
  //   menus: [
  //     {
  //       key: '/transaction-history',
  //       label: 'Transaction history',
  //       icon: 'DollarSign',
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
  // Reporting
  {
    name: 'Reporting',
    description: '',
    sort_order: 10,
    menus: [
      {
        key: '/reporting',
        label: 'Reporting',
        icon: 'FileText',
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
          {
            key: '/transaction-report',
            label: 'Transaction Report',
            icon: 'FileText',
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
    ],
  },
  // Localisation
  {
    name: 'Localisation',
    description: '',
    sort_order: 11,
    menus: [
      {
        key: '/localisation',
        label: 'Localisation',
        icon: 'Globe',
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
    ],
  },
  // Masters
  {
    name: 'Masters',
    description: '',
    sort_order: 12,
    menus: [
      {
        key: '/masters',
        label: 'Masters',
        icon: 'Settings',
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
    ],
  },
  // Support & Tickets
  {
    name: 'Support & Tickets',
    description: '',
    sort_order: 13,
    menus: [
      {
        key: '/support-tickets',
        label: 'Support & Tickets',
        icon: 'Ticket',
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
            key: '/tickets',
            label: 'Tickets',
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
        ],
      },
    ],
  },
  // System Administration
  {
    name: 'System Administration',
    description: '',
    sort_order: 14,
    menus: [
      {
        key: '/system-administration',
        label: 'System Administration',
        icon: 'Settings',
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
          {
            key: '/print-format-builder',
            label: 'Print Format Builder',
            icon: 'Printer',
            sort_order: 3,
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
  const flatten = (menus: Menu[]) => {
    for (const m of menus) {
      seedkeys.add(m.key ?? '');
      if (m.children) flatten(m.children);
    }
  };

  for (const group of menuGroups) {
    flatten(group.menus);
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

    // Upsert menus for this group
    await upsertMenuTree(group.menus, businessUnitRoleId, null, menuGroup.id);
  }
}

async function upsertMenuTree(
  menus: Menu[],
  businessUnitRoleId: number,
  parentId: number | null = null,
  menuGroupId: number,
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
        menu_group_id: menuGroupId,
      },
      create: {
        path: menu.key ?? '',
        label: menu.label,
        icon: menu.icon,
        sort_order: menu.sort_order,
        parent_id: parentId,
        menu_group_id: menuGroupId,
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
      await upsertMenuTree(children, businessUnitRoleId, persisted.id, menuGroupId);
    }
  }
}

export async function seedMenus(businessUnitRoleId: number): Promise<void> {
  console.log('📋 Seeding menus...');
  // await upsertMenuTree(menuSeed, businessUnitRoleId);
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
