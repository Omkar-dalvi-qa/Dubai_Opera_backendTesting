import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { organizationId } from '../fnb-scope';

export class FnbRecipesService {
  async listRecipes(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnb_recipe.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: { id: 'desc' },
    });
  }

  async createRecipe(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_recipe.create({
      data: {
        organization_id,
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_combo: body['is_combo'] === true,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getRecipeById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_recipe.findFirst({
      where: { id, organization_id, is_deleted: false },
      include: {
        items: {
          where: { is_deleted: false },
          include: { raw_material: true, uom: true },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!row) throw new Error('Recipe was not found');
    return row;
  }

  async updateRecipe(req: AuthenticatedRequest, id: number) {
    await this.getRecipeById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_recipe.update({
      where: { id },
      data: {
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        is_combo: body['is_combo'] !== undefined ? Boolean(body['is_combo']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async putRecipeItems(req: AuthenticatedRequest, recipeId: number) {
    const recipe = await this.getRecipeById(req, recipeId);
    const lines = (req.body as { lines?: unknown }).lines;
    if (!Array.isArray(lines)) throw new Error('Body must include lines array');

    await prisma.fnb_recipe_item.updateMany({
      where: { recipe_id: recipe.id },
      data: { is_deleted: true, is_active: false },
    });

    for (const line of lines) {
      const row = line as Record<string, unknown>;
      await prisma.fnb_recipe_item.create({
        data: {
          recipe_id: recipe.id,
          raw_material_id: Number(row['raw_material_id']),
          uom_id: Number(row['uom_id']),
          quantity: Number(row['quantity']),
          is_countable: row['is_countable'] === true,
          is_active: row['is_active'] !== false,
          is_deleted: false,
        },
      });
    }

    return this.getRecipeById(req, recipeId);
  }
}
