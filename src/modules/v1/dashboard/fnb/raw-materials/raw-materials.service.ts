import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { organizationId } from '../fnb-scope';

export class FnbRawMaterialsService {
  async listRawMaterialCategories(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnb_raw_material_category.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: { id: 'desc' },
    });
  }

  async createRawMaterialCategory(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_raw_material_category.create({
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

  async getRawMaterialCategoryById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_raw_material_category.findFirst({
      where: { id, organization_id, is_deleted: false },
    });
    if (!row) throw new Error('Raw material category was not found');
    return row;
  }

  async updateRawMaterialCategory(req: AuthenticatedRequest, id: number) {
    await this.getRawMaterialCategoryById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_raw_material_category.update({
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

  async listRawMaterials(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const catRaw = q['category_id'];
    const cat =
      catRaw === undefined ? undefined : Number(Array.isArray(catRaw) ? catRaw[0] : catRaw);
    const codeRaw = q['code'];
    const code = typeof codeRaw === 'string' ? codeRaw : Array.isArray(codeRaw) ? codeRaw[0] : undefined;
    const activeRaw = q['is_active'];
    const active =
      typeof activeRaw === 'string' ? activeRaw : Array.isArray(activeRaw) ? activeRaw[0] : undefined;
    return prisma.fnb_raw_material.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(Number.isFinite(cat) ? { category_id: cat } : {}),
        ...(code ? { code: { contains: code, mode: 'insensitive' } } : {}),
        ...(active === 'true' ? { is_active: true } : active === 'false' ? { is_active: false } : {}),
      },
      orderBy: { id: 'desc' },
    });
  }

  async createRawMaterial(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_raw_material.create({
      data: {
        organization_id,
        category_id: body['category_id'] != null ? Number(body['category_id']) : null,
        code: String(body['code'] ?? ''),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_rte: body['is_rte'] === true,
        is_perishable: body['is_perishable'] === true,
        stock_alert_qty: body['stock_alert_qty'] != null ? Number(body['stock_alert_qty']) : null,
        alert_uom_id: body['alert_uom_id'] != null ? Number(body['alert_uom_id']) : null,
        default_uom_id: body['default_uom_id'] != null ? Number(body['default_uom_id']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getRawMaterialById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_raw_material.findFirst({
      where: { id, organization_id, is_deleted: false },
    });
    if (!row) throw new Error('Raw material was not found');
    return row;
  }

  async updateRawMaterial(req: AuthenticatedRequest, id: number) {
    await this.getRawMaterialById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_raw_material.update({
      where: { id },
      data: {
        category_id:
          body['category_id'] !== undefined
            ? body['category_id'] == null
              ? null
              : Number(body['category_id'])
            : undefined,
        code: body['code'] !== undefined ? String(body['code']) : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        is_rte: body['is_rte'] !== undefined ? Boolean(body['is_rte']) : undefined,
        is_perishable: body['is_perishable'] !== undefined ? Boolean(body['is_perishable']) : undefined,
        stock_alert_qty:
          body['stock_alert_qty'] !== undefined
            ? body['stock_alert_qty'] == null
              ? null
              : Number(body['stock_alert_qty'])
            : undefined,
        alert_uom_id:
          body['alert_uom_id'] !== undefined
            ? body['alert_uom_id'] == null
              ? null
              : Number(body['alert_uom_id'])
            : undefined,
        default_uom_id:
          body['default_uom_id'] !== undefined
            ? body['default_uom_id'] == null
              ? null
              : Number(body['default_uom_id'])
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async getUomFromRawMaterial(req: AuthenticatedRequest, rawMaterialId: number) {
    const rm = await this.getRawMaterialById(req, rawMaterialId);
    if (rm.default_uom_id == null) return { raw_material_id: rm.id, uom_id: null as number | null };
    return { raw_material_id: rm.id, uom_id: rm.default_uom_id };
  }
}
