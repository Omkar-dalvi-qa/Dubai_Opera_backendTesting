// import { PrismaClient } from '@prisma/client';
import { Menu, MenuGroup } from '../../src/types/index';
import { prisma } from '../../src/config/prisma';

// const menuSeed: Menu[] = [
//   {
//     key: 'dashboard',
//     label: 'Dashboard',
//     icon: 'Layout',
//     sort_order: 1,
//     permissions: {
//       is_allowed: true,
//       read: true,
//       create: true,
//       update: true,
//       delete: true,
//     },
//     children: [
//       {
//         key: '/overview',
//         label: 'Overview',
//         icon: 'LayoutDashboard',
//         sort_order: 1,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/revenue-summary',
//         label: 'Revenue Summary',
//         icon: 'DollarSign',
//         sort_order: 2,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/slot-utilization',
//         label: 'Slot Utilization',
//         icon: 'CalendarDays',
//         sort_order: 3,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/booking-summary',
//         label: 'Booking Summary',
//         icon: 'CalendarCheck',
//         sort_order: 4,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/communication',
//         label: 'Communication',
//         icon: 'MessageSquare',
//         sort_order: 5,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/shift-summary',
//         label: 'Shift Summary',
//         icon: 'Clock',
//         sort_order: 6,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//     ],
//   },
//   {
//     key: 'entity',
//     label: 'Entity',
//     icon: 'Database',
//     sort_order: 2,
//     permissions: {
//       is_allowed: true,
//       read: true,
//       create: true,
//       update: true,
//       delete: true,
//     },
//     children: [
//       {
//         key: '/organizations',
//         label: 'Organization',
//         icon: 'Building',
//         sort_order: 1,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/business-units',
//         label: 'Business Unit',
//         icon: 'Briefcase',
//         sort_order: 2,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/locations',
//         label: 'Location',
//         icon: 'MapPin',
//         sort_order: 3,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/sub-locations',
//         label: 'Sub Location',
//         icon: 'Map',
//         sort_order: 4,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/tax-types',
//         label: 'Tax Type',
//         icon: 'Receipt',
//         sort_order: 5,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/ticket-types',
//         label: 'Ticket Type',
//         icon: 'Receipt',
//         sort_order: 5,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/ticket-classes',
//         label: 'Ticket Class',
//         icon: 'Receipt',
//         sort_order: 5,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//     ],
//   },
//   {
//     key: 'access-control',
//     label: 'Access Control',
//     icon: 'Shield',
//     sort_order: 3,
//     permissions: {
//       is_allowed: true,
//       read: true,
//       create: true,
//       update: true,
//       delete: true,
//     },
//     children: [
//       {
//         key: '/users',
//         label: 'Users',
//         icon: 'Users',
//         sort_order: 1,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/roles',
//         label: 'Roles',
//         icon: 'UserCog',
//         sort_order: 2,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//     ],
//   },
//   {
//     key: 'masters',
//     label: 'Masters',
//     icon: 'Settings',
//     sort_order: 4,
//     permissions: {
//       is_allowed: true,
//       read: true,
//       create: true,
//       update: true,
//       delete: true,
//     },
//     children: [
//       {
//         key: '/country',
//         label: 'Country',
//         icon: 'Globe',
//         sort_order: 1,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/city',
//         label: 'City',
//         icon: 'Building2',
//         sort_order: 2,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/languages',
//         label: 'Languages',
//         icon: 'Globe',
//         sort_order: 3,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//       {
//         key: '/currencies',
//         label: 'Currencies',
//         icon: 'Currency',
//         sort_order: 4,
//         permissions: {
//           is_allowed: true,
//           read: true,
//           create: true,
//           update: true,
//           delete: true,
//         },
//       },
//     ],
//   },
// ];

const menuSeed: MenuGroup[] = [
  {
    name: 'Customers & Reservations',
    description: '',
    sort_order: 1,
    menus: [
      {
        key: 'customers',
        label: 'Customers',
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
        key: 'reservations',
        label: 'Reservations',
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
  {
    name: 'Tickets & Access',
    description: '',
    sort_order: 2,
    menus: [
      {
        key: 'tickets',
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
          {
            key: '/print-jobs',
            label: 'Print Jobs',
            icon: 'Printer',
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
        key: '/barcode-links',
        label: 'Barcode Links',
        icon: 'Scan',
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
        key: '/access-codes',
        label: 'Access Codes',
        icon: 'Key',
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
  {
    name: 'Ticketing',
    description: '',
    sort_order: 3,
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
        key: 'ticket-types',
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
        children: [
          {
            key: '/ticket-types',
            label: 'Ticket Types',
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
            key: '/type-mappings',
            label: 'Type Mappings',
            icon: 'Link',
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
  {
    name: 'Pricing',
    description: '',
    sort_order: 4,
    menus: [
      {
        key: 'price-card',
        label: 'Price Card',
        icon: 'CreditCard',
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
            key: '/price-cards',
            label: 'Price Cards',
            icon: 'CreditCard',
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
            key: '/pricing-rules',
            label: 'Pricing Rules',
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
      {
        key: 'products',
        label: 'Products',
        icon: 'Package',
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
            key: '/skus',
            label: 'SKUs',
            icon: 'Barcode',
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
            key: '/categories',
            label: 'Categories',
            icon: 'Folder',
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
      {
        key: '/tax-types',
        label: 'Tax Types',
        icon: 'Receipt',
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
  {
    name: 'Scheduling',
    description: '',
    sort_order: 5,
    menus: [
      {
        key: 'schedules',
        label: 'Schedules',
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
            key: '/schedules',
            label: 'Schedules',
            icon: 'Calendar',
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
            key: '/price-overrides',
            label: 'Price Overrides',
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
        ],
      },
      {
        key: '/time-slots',
        label: 'Time Slots',
        icon: 'Clock',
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
    name: 'Aggregators',
    description: '',
    sort_order: 6,
    menus: [
      {
        key: 'aggregators',
        label: 'Aggregators',
        icon: 'Network',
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
            key: '/aggregators',
            label: 'Aggregators',
            icon: 'Network',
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
            key: '/api-tokens',
            label: 'API Tokens',
            icon: 'Key',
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
            key: '/product-mappings',
            label: 'Product Mappings',
            icon: 'Link',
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
            key: '/pricing',
            label: 'Pricing',
            icon: 'DollarSign',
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
    name: 'Offers & Promotions',
    description: '',
    sort_order: 7,
    menus: [
      {
        key: 'bank-offers',
        label: 'Bank Offers',
        icon: 'CreditCard',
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
            key: '/bank-offers',
            label: 'Bank Offers',
            icon: 'CreditCard',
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
            key: '/bin-ranges',
            label: 'BIN Ranges',
            icon: 'Hash',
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
        key: '/promotions',
        label: 'Promotions',
        icon: 'Tag',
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
        key: 'vouchers',
        label: 'Vouchers',
        icon: 'Ticket',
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
            key: '/vouchers',
            label: 'Vouchers',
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
            key: '/redemptions',
            label: 'Redemptions',
            icon: 'CheckCircle',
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
        key: '/offer-logs',
        label: 'Offer Logs',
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
    ],
  },
  {
    name: 'Payments & Transactions',
    description: '',
    sort_order: 8,
    menus: [
      {
        key: '/payment-modes',
        label: 'Payment Modes',
        icon: 'CreditCard',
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
        key: 'transactions',
        label: 'Transactions',
        icon: 'DollarSign',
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
            key: '/transaction',
            label: 'Transaction',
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
            key: '/payments',
            label: 'Payments',
            icon: 'CreditCard',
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
        key: '/gateway-logs',
        label: 'Gateway Logs',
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
    ],
  },
  {
    name: 'Terminals & Devices',
    description: '',
    sort_order: 9,
    menus: [
      {
        key: '/terminals',
        label: 'Terminals',
        icon: 'Monitor',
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
        key: '/device-type',
        label: 'Device Type',
        icon: 'Settings',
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
    name: 'Print Layout',
    description: '',
    sort_order: 10,
    menus: [
      {
        key: 'print-templates',
        label: 'Print Templates',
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
            key: '/templates',
            label: 'Templates',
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
            key: '/layout-elements',
            label: 'Layout Elements',
            icon: 'Layout',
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
  {
    name: 'Localization',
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
        key: 'languages',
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
        children: [
          {
            key: '/languages',
            label: 'Languages',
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
            key: '/translations',
            label: 'Translations',
            icon: 'Languages',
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
  {
    name: 'Communication Logs',
    description: '',
    sort_order: 12,
    menus: [
      {
        key: '/email-logs',
        label: 'Email Logs',
        icon: 'Mail',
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
        key: '/sms-logs',
        label: 'SMS Logs',
        icon: 'MessageSquare',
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
    name: 'Smart Support',
    description: '',
    sort_order: 13,
    menus: [
      {
        key: '/support-tickets',
        label: 'Support Tickets',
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
        key: '/expertise',
        label: 'Expertise',
        icon: 'Brain',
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
    name: 'System',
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
      {
        key: '/settings',
        label: 'Settings',
        icon: 'Settings',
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
];

async function syncMenuTree(menuGroups: MenuGroup[], businessUnitRoleId: string) {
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
  businessUnitRoleId: string,
  parentId: string | null = null,
  menuGroupId: string,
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
