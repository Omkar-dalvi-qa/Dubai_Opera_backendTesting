import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

export class FnbCatalogService {
  async listFoodCategories(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnb_food_category.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
    });
  }

  async createFoodCategory(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_food_category.create({
      data: {
        organization_id,
        parent_id: body['parent_id'] != null ? Number(body['parent_id']) : null,
        code: body['code'] != null ? String(body['code']) : null,
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        sort_order: body['sort_order'] != null ? Number(body['sort_order']) : 0,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getFoodCategoryById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_food_category.findFirst({
      where: { id, organization_id, is_deleted: false },
    });
    if (!row) throw new Error('Food category was not found');
    return row;
  }

  async updateFoodCategory(req: AuthenticatedRequest, id: number) {
    await this.getFoodCategoryById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_food_category.update({
      where: { id },
      data: {
        parent_id:
          body['parent_id'] !== undefined
            ? body['parent_id'] == null
              ? null
              : Number(body['parent_id'])
            : undefined,
        code: body['code'] !== undefined ? (body['code'] == null ? null : String(body['code'])) : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        sort_order: body['sort_order'] !== undefined ? Number(body['sort_order']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async getFoodCategoryContent(req: AuthenticatedRequest, foodCategoryId: number) {
    await this.getFoodCategoryById(req, foodCategoryId);
    return prisma.fnb_category_content.findMany({
      where: { food_category_id: foodCategoryId, is_deleted: false },
    });
  }

  async putFoodCategoryContent(req: AuthenticatedRequest, foodCategoryId: number) {
    await this.getFoodCategoryById(req, foodCategoryId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    return prisma.$transaction(async tx => {
      await tx.fnb_category_content.updateMany({
        where: { food_category_id: foodCategoryId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        await tx.fnb_category_content.create({
          data: {
            food_category_id: foodCategoryId,
            locale: row['locale'] != null ? String(row['locale']) : null,
            title: String(row['title'] ?? ''),
            description: row['description'] != null ? String(row['description']) : null,
            meta: row['meta'] != null ? (row['meta'] as object) : undefined,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnb_category_content.findMany({
        where: { food_category_id: foodCategoryId, is_deleted: false },
      });
    });
  }

  async listStations(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnb_station.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: { id: 'desc' },
    });
  }

  async createStation(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_station.create({
      data: {
        organization_id,
        business_unit_id:
          body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        code: String(body['code'] ?? ''),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getStationById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_station.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Station was not found');
    return row;
  }

  async updateStation(req: AuthenticatedRequest, id: number) {
    await this.getStationById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_station.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        code: body['code'] !== undefined ? String(body['code']) : undefined,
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

  async listVipPrograms(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnb_vip.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: { id: 'desc' },
    });
  }

  async createVipProgram(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_vip.create({
      data: {
        organization_id,
        business_unit_id:
          body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        rules_json:
          body['rules_json'] != null ? (body['rules_json'] as Prisma.InputJsonValue) : undefined,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getVipProgramById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_vip.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('VIP program was not found');
    return row;
  }

  async updateVipProgram(req: AuthenticatedRequest, id: number) {
    await this.getVipProgramById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_vip.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        rules_json:
          body['rules_json'] === undefined
            ? undefined
            : body['rules_json'] === null
              ? Prisma.JsonNull
              : (body['rules_json'] as Prisma.InputJsonValue),
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }
}
