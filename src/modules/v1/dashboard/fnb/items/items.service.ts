import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

async function itemInOrg(req: AuthenticatedRequest, id: number) {
  const organization_id = organizationId(req);
  const item = await prisma.fnd_item.findFirst({ where: { id, organization_id, is_deleted: false } });
  if (!item) throw new Error('Item was not found');
  return item;
}

export class FnbItemsService {
  async listItems(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const sq = (k: string) => {
      const v = q[k];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const fc = sq('food_category_id');
    const r = sq('recipe_id');
    const active = sq('is_active');
    return prisma.fnd_item.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(fc != null && fc !== '' && Number.isFinite(Number(fc)) ? { food_category_id: Number(fc) } : {}),
        ...(r != null && r !== '' && Number.isFinite(Number(r)) ? { recipe_id: Number(r) } : {}),
        ...(active === 'true' ? { is_active: true } : active === 'false' ? { is_active: false } : {}),
      },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
    });
  }

  async createItem(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    if (body['food_category_id'] != null) {
      const fc = await prisma.fnd_food_category.findFirst({
        where: { id: Number(body['food_category_id']), organization_id, is_deleted: false },
      });
      if (!fc) throw new Error('Food category was not found');
    }
    if (body['recipe_id'] != null) {
      const rec = await prisma.fnd_recipe.findFirst({
        where: { id: Number(body['recipe_id']), organization_id, is_deleted: false },
      });
      if (!rec) throw new Error('Recipe was not found');
    }
    return prisma.fnd_item.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        food_category_id: body['food_category_id'] != null ? Number(body['food_category_id']) : null,
        recipe_id: body['recipe_id'] != null ? Number(body['recipe_id']) : null,
        item_code: String(body['item_code'] ?? ''),
        item_name: String(body['item_name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        item_is_veg: body['item_is_veg'] !== false,
        includes_egg: body['includes_egg'] === true,
        is_combo: body['is_combo'] === true,
        has_modifiers: body['has_modifiers'] === true,
        is_sellable: body['is_sellable'] !== false,
        image_url: body['image_url'] != null ? String(body['image_url']) : null,
        sort_order: body['sort_order'] != null ? Number(body['sort_order']) : 0,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getItemById(req: AuthenticatedRequest, id: number) {
    return itemInOrg(req, id);
  }

  async updateItem(req: AuthenticatedRequest, id: number) {
    await itemInOrg(req, id);
    const body = req.body as Record<string, unknown>;
    if (body['food_category_id'] !== undefined && body['food_category_id'] != null) {
      const fc = await prisma.fnd_food_category.findFirst({
        where: { id: Number(body['food_category_id']), organization_id: organizationId(req), is_deleted: false },
      });
      if (!fc) throw new Error('Food category was not found');
    }
    if (body['recipe_id'] !== undefined && body['recipe_id'] != null) {
      const rec = await prisma.fnd_recipe.findFirst({
        where: { id: Number(body['recipe_id']), organization_id: organizationId(req), is_deleted: false },
      });
      if (!rec) throw new Error('Recipe was not found');
    }
    return prisma.fnd_item.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        food_category_id:
          body['food_category_id'] !== undefined
            ? body['food_category_id'] == null
              ? null
              : Number(body['food_category_id'])
            : undefined,
        recipe_id:
          body['recipe_id'] !== undefined
            ? body['recipe_id'] == null
              ? null
              : Number(body['recipe_id'])
            : undefined,
        item_code: body['item_code'] !== undefined ? String(body['item_code']) : undefined,
        item_name: body['item_name'] !== undefined ? String(body['item_name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        item_is_veg: body['item_is_veg'] !== undefined ? Boolean(body['item_is_veg']) : undefined,
        includes_egg: body['includes_egg'] !== undefined ? Boolean(body['includes_egg']) : undefined,
        is_combo: body['is_combo'] !== undefined ? Boolean(body['is_combo']) : undefined,
        has_modifiers: body['has_modifiers'] !== undefined ? Boolean(body['has_modifiers']) : undefined,
        is_sellable: body['is_sellable'] !== undefined ? Boolean(body['is_sellable']) : undefined,
        image_url: body['image_url'] !== undefined ? (body['image_url'] == null ? null : String(body['image_url'])) : undefined,
        sort_order: body['sort_order'] !== undefined ? Number(body['sort_order']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async getItemContent(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    return prisma.fnd_item_content.findMany({ where: { item_id: itemId, is_deleted: false } });
  }

  async putItemContent(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    return prisma.$transaction(async tx => {
      await tx.fnd_item_content.updateMany({
        where: { item_id: itemId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        await tx.fnd_item_content.create({
          data: {
            item_id: itemId,
            locale: row['locale'] != null ? String(row['locale']) : null,
            title: String(row['title'] ?? ''),
            body: row['body'] != null ? String(row['body']) : null,
            meta: row['meta'] != null ? (row['meta'] as Prisma.InputJsonValue) : undefined,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnd_item_content.findMany({ where: { item_id: itemId, is_deleted: false } });
    });
  }

  async listCustomizations(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnd_customization.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: { id: 'desc' },
    });
  }

  async createCustomization(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_customization.create({
      data: {
        organization_id,
        code: String(body['code'] ?? ''),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        extra_price: body['extra_price'] != null ? Number(body['extra_price']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateCustomization(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_customization.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Customization was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_customization.update({
      where: { id },
      data: {
        code: body['code'] !== undefined ? String(body['code']) : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        extra_price:
          body['extra_price'] !== undefined
            ? body['extra_price'] == null
              ? null
              : Number(body['extra_price'])
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async getCustomizationMappings(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    return prisma.fnd_customization_mapping.findMany({
      where: { item_id: itemId, is_deleted: false },
      orderBy: { sort_order: 'asc' },
    });
  }

  async putCustomizationMappings(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    const organization_id = organizationId(req);
    return prisma.$transaction(async tx => {
      await tx.fnd_customization_mapping.updateMany({
        where: { item_id: itemId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        const cid = Number(row['customization_id']);
        const cust = await tx.fnd_customization.findFirst({
          where: { id: cid, organization_id, is_deleted: false },
        });
        if (!cust) throw new Error('Customization was not found');
        await tx.fnd_customization_mapping.create({
          data: {
            item_id: itemId,
            customization_id: cid,
            is_required: row['is_required'] === true,
            sort_order: row['sort_order'] != null ? Number(row['sort_order']) : 0,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnd_customization_mapping.findMany({
        where: { item_id: itemId, is_deleted: false },
        orderBy: { sort_order: 'asc' },
      });
    });
  }

  async getComboComponents(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    return prisma.fnd_combo_mapping.findMany({
      where: { parent_item_id: itemId, is_deleted: false },
      orderBy: { sort_order: 'asc' },
    });
  }

  async putComboComponents(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    const organization_id = organizationId(req);
    return prisma.$transaction(async tx => {
      await tx.fnd_combo_mapping.updateMany({
        where: { parent_item_id: itemId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        const childId = Number(row['child_item_id']);
        const child = await tx.fnd_item.findFirst({
          where: { id: childId, organization_id, is_deleted: false },
        });
        if (!child) throw new Error('Combo child item was not found');
        await tx.fnd_combo_mapping.create({
          data: {
            parent_item_id: itemId,
            child_item_id: childId,
            quantity: row['quantity'] != null ? Number(row['quantity']) : 1,
            sort_order: row['sort_order'] != null ? Number(row['sort_order']) : 0,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnd_combo_mapping.findMany({
        where: { parent_item_id: itemId, is_deleted: false },
        orderBy: { sort_order: 'asc' },
      });
    });
  }

  async getModifierMappings(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    return prisma.fnd_modifier_mapping.findMany({
      where: { item_id: itemId, is_deleted: false },
      orderBy: { sort_order: 'asc' },
    });
  }

  async putModifierMappings(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    const organization_id = organizationId(req);
    return prisma.$transaction(async tx => {
      await tx.fnd_modifier_mapping.updateMany({
        where: { item_id: itemId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        const mcid = Number(row['modifier_category_id']);
        const mc = await tx.fnd_modifier_category.findFirst({
          where: { id: mcid, organization_id, is_deleted: false },
        });
        if (!mc) throw new Error('Modifier category was not found');
        await tx.fnd_modifier_mapping.create({
          data: {
            item_id: itemId,
            modifier_category_id: mcid,
            sort_order: row['sort_order'] != null ? Number(row['sort_order']) : 0,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnd_modifier_mapping.findMany({
        where: { item_id: itemId, is_deleted: false },
        orderBy: { sort_order: 'asc' },
      });
    });
  }

  async getModifierAlternates(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    return prisma.fnd_modifier_alternate_item_mapping.findMany({
      where: { item_id: itemId, is_deleted: false },
      orderBy: { sort_order: 'asc' },
    });
  }

  async putModifierAlternates(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    const organization_id = organizationId(req);
    return prisma.$transaction(async tx => {
      await tx.fnd_modifier_alternate_item_mapping.updateMany({
        where: { item_id: itemId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        const altId = Number(row['alt_item_id']);
        const alt = await tx.fnd_item.findFirst({
          where: { id: altId, organization_id, is_deleted: false },
        });
        if (!alt) throw new Error('Alternate item was not found');
        await tx.fnd_modifier_alternate_item_mapping.create({
          data: {
            item_id: itemId,
            alt_item_id: altId,
            sort_order: row['sort_order'] != null ? Number(row['sort_order']) : 0,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnd_modifier_alternate_item_mapping.findMany({
        where: { item_id: itemId, is_deleted: false },
        orderBy: { sort_order: 'asc' },
      });
    });
  }

  async listCostPricesForItem(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnd_item_cost_price.findMany({
      where: {
        item_id: itemId,
        is_deleted: false,
        ...(bu != null ? { business_unit_id: bu } : {}),
      },
      orderBy: { id: 'desc' },
    });
  }

  async createCostPriceForItem(req: AuthenticatedRequest, itemId: number) {
    await itemInOrg(req, itemId);
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_item_cost_price.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : null,
        item_id: itemId,
        cost_price: Number(body['cost_price']),
        currency_code: body['currency_code'] != null ? String(body['currency_code']) : null,
        effective_from: body['effective_from'] != null ? new Date(String(body['effective_from'])) : null,
        effective_to: body['effective_to'] != null ? new Date(String(body['effective_to'])) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }
}
