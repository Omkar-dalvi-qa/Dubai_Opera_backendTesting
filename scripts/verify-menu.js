const { PrismaClient } = require('@prisma/client');

async function verifyMenu() {
  const prisma = new PrismaClient();

  try {
    console.log('Checking if pricing rules menu exists...');

    // Check if the menu item exists
    const menu = await prisma.menus.findFirst({
      where: {
        path: '/pricing-rules',
        is_deleted: false,
      },
      include: {
        menu_group: true,
      },
    });

    if (menu) {
      console.log('✅ Pricing Rules menu found:', {
        id: menu.id,
        path: menu.path,
        label: menu.label,
        group: menu.menu_group?.name,
        sort_order: menu.sort_order,
      });

      // Check if role menu access exists
      const roleAccess = await prisma.role_menu_access.findMany({
        where: {
          menu_id: menu.id,
          is_deleted: false,
        },
        include: {
          bussiness_unit_role: true,
        },
      });

      console.log('Role menu access entries:', roleAccess.length);
      roleAccess.forEach(access => {
        console.log('- Role:', access.bussiness_unit_role?.id, 'Can read:', access.can_read);
      });
    } else {
      console.log('❌ Pricing Rules menu NOT found in database');
    }

    // Check all menus in Products group
    const productMenus = await prisma.menus.findMany({
      where: {
        menu_group: {
          name: 'Products',
        },
        is_deleted: false,
      },
      orderBy: {
        sort_order: 'asc',
      },
    });

    console.log('\nAll menus in Products group:');
    productMenus.forEach(m => {
      console.log(`- ${m.label} (${m.path}) - Sort: ${m.sort_order}`);
    });
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

verifyMenu();


