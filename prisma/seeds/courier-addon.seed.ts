import { product_type } from '@prisma/client';
import { prisma } from '../../src/config/prisma';
import { COURIER_ADDON_NAME } from '../../src/modules/v1/external-new/booking/courier-addon.helper';

export async function seedCourierAddon(organizationId?: number): Promise<number> {
  console.log('📦 Seeding Courier addon...');

  const existing = await prisma.addon.findFirst({
    where: {
      name: COURIER_ADDON_NAME,
      is_deleted: false,
    },
  });

  const addonData = {
    id: 99,
    name: COURIER_ADDON_NAME,
    description: 'Courier delivery for event tickets and merchandise.',
    product_type: product_type.EVENT,
    is_required: false,
    price: 25,
    sort_order: 999,
    show_on_product_page: false,
    days_of_week: [] as string[],
    is_active: true,
    is_deleted: false,
  };

  const addon = existing
    ? await prisma.addon.update({
        where: { id: existing.id },
        data: addonData,
      })
    : await prisma.addon.create({
        data: addonData,
      });

  const productWhere: {
    product_type: typeof product_type.EVENT;
    is_deleted: boolean;
    organization_id?: number;
  } = {
    product_type: product_type.EVENT,
    is_deleted: false,
  };

  if (organizationId != null && organizationId > 0) {
    productWhere.organization_id = organizationId;
  }

  const eventProducts = await prisma.product.findMany({
    where: productWhere,
    select: { id: true },
  });

  let linkedCount = 0;
  for (const product of eventProducts) {
    const link = await prisma.product_addon.findFirst({
      where: {
        product_id: product.id,
        addon_id: addon.id,
      },
    });

    if (!link) {
      await prisma.product_addon.create({
        data: {
          product_id: product.id,
          addon_id: addon.id,
        },
      });
      linkedCount++;
    }
  }

  console.log(
    `✅ Courier addon id=${addon.id} linked to ${linkedCount} new EVENT product(s) (${eventProducts.length} total).`,
  );

  return addon.id;
}

if (require.main === module) {
  (async () => {
    try {
      const orgArg = process.argv[2];
      const organizationId = orgArg ? Number(orgArg) : undefined;
      await seedCourierAddon(
        organizationId != null && Number.isFinite(organizationId) && organizationId > 0
          ? organizationId
          : undefined,
      );
      console.log('Courier addon seeding completed.');
    } catch (err) {
      console.error('Courier addon seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
