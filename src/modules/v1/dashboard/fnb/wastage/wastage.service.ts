import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

export class FnbWastageService {
  async listWastage(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnd_wastage.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: { id: 'desc' },
    });
  }

  async createWastage(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_wastage.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        reason: body['reason'] != null ? String(body['reason']) : null,
        wastage_date: body['wastage_date'] != null ? new Date(String(body['wastage_date'])) : new Date(),
        meta: body['meta'] != null ? (body['meta'] as Prisma.InputJsonValue) : undefined,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getWastageById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_wastage.findFirst({
      where: { id, organization_id, is_deleted: false },
      include: { items: true, stocks: true },
    });
    if (!row) throw new Error('Wastage was not found');
    return row;
  }

  async updateWastage(req: AuthenticatedRequest, id: number) {
    await this.getWastageById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_wastage.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        reason: body['reason'] !== undefined ? (body['reason'] == null ? null : String(body['reason'])) : undefined,
        wastage_date: body['wastage_date'] !== undefined ? new Date(String(body['wastage_date'])) : undefined,
        meta:
          body['meta'] === undefined
            ? undefined
            : body['meta'] === null
              ? Prisma.JsonNull
              : (body['meta'] as Prisma.InputJsonValue),
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async putWastageLines(req: AuthenticatedRequest, wastageId: number) {
    await this.getWastageById(req, wastageId);
    const body = req.body as { item_lines?: unknown[]; stock_lines?: unknown[] };
    const itemLines = Array.isArray(body.item_lines) ? body.item_lines : [];
    const stockLines = Array.isArray(body.stock_lines) ? body.stock_lines : [];

    return prisma.$transaction(async tx => {
      await tx.fnd_item_wastage_log.deleteMany({ where: { wastage_id: wastageId } });
      await tx.fnd_wastage_stock.deleteMany({ where: { wastage_id: wastageId } });

      for (const line of itemLines) {
        const row = line as Record<string, unknown>;
        await tx.fnd_item_wastage_log.create({
          data: {
            wastage_id: wastageId,
            item_id: row['item_id'] != null ? Number(row['item_id']) : null,
            raw_material_id: row['raw_material_id'] != null ? Number(row['raw_material_id']) : null,
            quantity: Number(row['quantity']),
            uom_id: row['uom_id'] != null ? Number(row['uom_id']) : null,
            meta: row['meta'] != null ? (row['meta'] as Prisma.InputJsonValue) : undefined,
          },
        });
      }
      for (const line of stockLines) {
        const row = line as Record<string, unknown>;
        await tx.fnd_wastage_stock.create({
          data: {
            wastage_id: wastageId,
            store_id: row['store_id'] != null ? Number(row['store_id']) : null,
            raw_material_id: row['raw_material_id'] != null ? Number(row['raw_material_id']) : null,
            quantity: Number(row['quantity']),
            meta: row['meta'] != null ? (row['meta'] as Prisma.InputJsonValue) : undefined,
          },
        });
      }

      return tx.fnd_wastage.findFirst({
        where: { id: wastageId },
        include: { items: true, stocks: true },
      });
    });
  }

  async listGoodsReturns(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnd_goods_return.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: { id: 'desc' },
    });
  }

  async createGoodsReturn(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_goods_return.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        reference: body['reference'] != null ? String(body['reference']) : null,
        status: body['status'] != null ? String(body['status']) : null,
        total_amount: body['total_amount'] != null ? Number(body['total_amount']) : null,
        meta: body['meta'] != null ? (body['meta'] as Prisma.InputJsonValue) : undefined,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }
}
