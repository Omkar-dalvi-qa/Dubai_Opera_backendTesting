import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

export class FnbInventoryService {
  async listStores(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnd_store_management.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: { id: 'desc' },
    });
  }

  async createStore(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_store_management.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        code: String(body['code'] ?? ''),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_default: body['is_default'] === true,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getStoreById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_store_management.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Store was not found');
    return row;
  }

  async updateStore(req: AuthenticatedRequest, id: number) {
    await this.getStoreById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_store_management.update({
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
        is_default: body['is_default'] !== undefined ? Boolean(body['is_default']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async listStock(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const g = (k: string) => {
      const v = q[k];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const storeId = g('store_id');
    const rmId = g('raw_material_id');
    return prisma.fnd_stock.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(storeId != null && storeId !== '' ? { store_id: Number(storeId) } : {}),
        ...(rmId != null && rmId !== '' ? { raw_material_id: Number(rmId) } : {}),
      },
      include: { store: true, raw_material: true, uom: true },
      orderBy: { id: 'desc' },
    });
  }

  async updateStock(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_stock.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Stock row was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_stock.update({
      where: { id },
      data: {
        quantity_on_hand: body['quantity_on_hand'] !== undefined ? Number(body['quantity_on_hand']) : undefined,
        reserved_qty: body['reserved_qty'] !== undefined ? Number(body['reserved_qty']) : undefined,
        uom_id: body['uom_id'] !== undefined ? Number(body['uom_id']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async listStockIn(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const poRaw = q['purchase_order_id'];
    const poId = poRaw === undefined ? undefined : Number(Array.isArray(poRaw) ? poRaw[0] : poRaw);
    return prisma.fnd_stock_in.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(bu != null ? { business_unit_id: bu } : {}),
        ...(Number.isFinite(poId) ? { purchase_order_id: poId } : {}),
      },
      orderBy: { id: 'desc' },
    });
  }

  async createStockIn(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_stock_in.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        purchase_order_id: body['purchase_order_id'] != null ? Number(body['purchase_order_id']) : null,
        raw_material_id: Number(body['raw_material_id']),
        quantity: Number(body['quantity']),
        uom_id: Number(body['uom_id']),
        grn_reference: body['grn_reference'] != null ? String(body['grn_reference']) : null,
        meta: body['meta'] != null ? (body['meta'] as Prisma.InputJsonValue) : undefined,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateStockIn(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_stock_in.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Stock-in row was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_stock_in.update({
      where: { id },
      data: {
        quantity: body['quantity'] !== undefined ? Number(body['quantity']) : undefined,
        grn_reference:
          body['grn_reference'] !== undefined
            ? body['grn_reference'] == null
              ? null
              : String(body['grn_reference'])
            : undefined,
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

  async listTransferStockLogs(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnd_transfer_stock_log.findMany({
      where: { organization_id },
      orderBy: { id: 'desc' },
      take: 500,
    });
  }

  async createTransferStock(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_transfer_stock_log.create({
      data: {
        organization_id,
        from_store_id: body['from_store_id'] != null ? Number(body['from_store_id']) : null,
        to_store_id: body['to_store_id'] != null ? Number(body['to_store_id']) : null,
        raw_material_id: body['raw_material_id'] != null ? Number(body['raw_material_id']) : null,
        quantity: Number(body['quantity']),
        status: body['status'] != null ? String(body['status']) : null,
        meta: body['meta'] != null ? (body['meta'] as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  async createPhysicalStock(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_physical_stock.create({
      data: {
        organization_id,
        store_id: body['store_id'] != null ? Number(body['store_id']) : null,
        payload: (body['payload'] ?? {}) as Prisma.InputJsonValue,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async listStockLogs(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const g = (k: string) => {
      const v = q[k];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const storeId = g('store_id');
    return prisma.fnd_stock_log.findMany({
      where: {
        organization_id,
        ...(storeId != null && storeId !== '' ? { store_id: Number(storeId) } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 500,
    });
  }

  async listStockDeductionLogs(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const txRaw = q['transaction_id'];
    const txId = txRaw === undefined ? undefined : Number(Array.isArray(txRaw) ? txRaw[0] : txRaw);
    return prisma.fnd_stock_deduction_log.findMany({
      where: {
        organization_id,
        ...(Number.isFinite(txId) ? { transaction_id: txId } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 500,
    });
  }
}
