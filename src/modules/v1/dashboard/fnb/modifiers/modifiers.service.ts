import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { organizationId } from '../fnb-scope';

export class FnbModifiersService {
  async listModifierCategories(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnd_modifier_category.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: { id: 'desc' },
    });
  }

  async createModifierCategory(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_modifier_category.create({
      data: {
        organization_id,
        code: body['code'] != null ? String(body['code']) : null,
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getModifierCategoryById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_modifier_category.findFirst({
      where: { id, organization_id, is_deleted: false },
    });
    if (!row) throw new Error('Modifier category was not found');
    return row;
  }

  async updateModifierCategory(req: AuthenticatedRequest, id: number) {
    await this.getModifierCategoryById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_modifier_category.update({
      where: { id },
      data: {
        code: body['code'] !== undefined ? (body['code'] == null ? null : String(body['code'])) : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }
}
