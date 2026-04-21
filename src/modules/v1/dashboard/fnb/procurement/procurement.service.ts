import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

function num(v: unknown): number {
  return Number(v);
}

export class FnbProcurementService {
  async listPurchaseOrders(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const g = (k: string) => {
      const v = q[k];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const status = g('status');
    const bu = businessUnitIdOrNull(req);
    return prisma.fnb_purchase_order.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(status ? { status } : {}),
        ...(bu != null ? { business_unit_id: bu } : {}),
      },
      include: { items: { where: { is_deleted: false } } },
      orderBy: { id: 'desc' },
    });
  }

  async createPurchaseOrder(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    const vendor_id = num(body['vendor_id']);
    const vendor = await prisma.fnb_vendor.findFirst({
      where: { id: vendor_id, organization_id, is_deleted: false },
    });
    if (!vendor) throw new Error('Vendor was not found');

    const linesRaw = body['lines'];
    if (!Array.isArray(linesRaw) || linesRaw.length === 0) {
      throw new Error('Body must include a non-empty lines array');
    }

    let total = body['total_amount'] != null ? num(body['total_amount']) : 0;
    const lineCreates: {
      raw_material_id: number;
      uom_id: number;
      quantity: number;
      unit_price: number;
      line_total: number;
      vendor_rate_id: number | null;
    }[] = [];

    for (const line of linesRaw) {
      const row = line as Record<string, unknown>;
      const qty = num(row['quantity']);
      const unit = num(row['unit_price']);
      const lineTotal = row['line_total'] != null ? num(row['line_total']) : qty * unit;
      lineCreates.push({
        raw_material_id: num(row['raw_material_id']),
        uom_id: num(row['uom_id']),
        quantity: qty,
        unit_price: unit,
        line_total: lineTotal,
        vendor_rate_id: row['vendor_rate_id'] != null ? num(row['vendor_rate_id']) : null,
      });
    }

    if (!total) {
      total = lineCreates.reduce((s, l) => s + l.line_total, 0);
    }

    const po_date = body['po_date'] != null ? new Date(String(body['po_date'])) : new Date();

    return prisma.$transaction(async tx => {
      const po = await tx.fnb_purchase_order.create({
        data: {
          organization_id,
          business_unit_id: body['business_unit_id'] != null ? num(body['business_unit_id']) : businessUnitIdOrNull(req),
          vendor_id,
          po_number: body['po_number'] != null ? String(body['po_number']) : null,
          po_date,
          total_amount: total,
          currency_code: body['currency_code'] != null ? String(body['currency_code']) : null,
          status: body['status'] != null ? String(body['status']) : 'draft',
          is_locked: false,
          is_active: true,
          is_deleted: false,
        },
      });
      for (const l of lineCreates) {
        await tx.fnb_purchase_order_item.create({
          data: {
            purchase_order_id: po.id,
            raw_material_id: l.raw_material_id,
            uom_id: l.uom_id,
            quantity: l.quantity,
            unit_price: l.unit_price,
            line_total: l.line_total,
            vendor_rate_id: l.vendor_rate_id,
            is_active: true,
            is_deleted: false,
          },
        });
      }
      await tx.fnb_purchase_order_history.create({
        data: {
          purchase_order_id: po.id,
          action: 'created',
          payload: { source: 'dashboard' } as Prisma.InputJsonValue,
        },
      });
      return tx.fnb_purchase_order.findFirst({
        where: { id: po.id },
        include: { items: { where: { is_deleted: false } } },
      });
    });
  }

  async getPurchaseOrderById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_purchase_order.findFirst({
      where: { id, organization_id, is_deleted: false },
      include: { items: { where: { is_deleted: false } }, vendor: true },
    });
    if (!row) throw new Error('Purchase order was not found');
    return row;
  }

  async updatePurchaseOrder(req: AuthenticatedRequest, id: number) {
    const header = await this.getPurchaseOrderById(req, id);
    if (header.is_locked) throw new Error('Purchase order is locked');
    const body = req.body as Record<string, unknown>;

    return prisma.$transaction(async tx => {
      await tx.fnb_purchase_order.update({
        where: { id },
        data: {
          vendor_id: body['vendor_id'] !== undefined ? num(body['vendor_id']) : undefined,
          po_number: body['po_number'] !== undefined ? (body['po_number'] == null ? null : String(body['po_number'])) : undefined,
          po_date: body['po_date'] !== undefined ? new Date(String(body['po_date'])) : undefined,
          total_amount: body['total_amount'] !== undefined ? num(body['total_amount']) : undefined,
          currency_code:
            body['currency_code'] !== undefined
              ? body['currency_code'] == null
                ? null
                : String(body['currency_code'])
              : undefined,
          status: body['status'] !== undefined ? (body['status'] == null ? null : String(body['status'])) : undefined,
          business_unit_id:
            body['business_unit_id'] !== undefined
              ? body['business_unit_id'] == null
                ? null
                : num(body['business_unit_id'])
              : undefined,
        },
      });

      if (Array.isArray(body['lines'])) {
        await tx.fnb_purchase_order_item.updateMany({
          where: { purchase_order_id: id },
          data: { is_deleted: true, is_active: false },
        });
        let sum = 0;
        for (const line of body['lines']) {
          const row = line as Record<string, unknown>;
          const qty = num(row['quantity']);
          const unit = num(row['unit_price']);
          const lineTotal = row['line_total'] != null ? num(row['line_total']) : qty * unit;
          sum += lineTotal;
          await tx.fnb_purchase_order_item.create({
            data: {
              purchase_order_id: id,
              raw_material_id: num(row['raw_material_id']),
              uom_id: num(row['uom_id']),
              quantity: qty,
              unit_price: unit,
              line_total: lineTotal,
              vendor_rate_id: row['vendor_rate_id'] != null ? num(row['vendor_rate_id']) : null,
              is_active: true,
              is_deleted: false,
            },
          });
        }
        if (body['total_amount'] === undefined) {
          await tx.fnb_purchase_order.update({ where: { id }, data: { total_amount: sum } });
        }
      }

      return tx.fnb_purchase_order.findFirst({
        where: { id },
        include: { items: { where: { is_deleted: false } } },
      });
    });
  }

  async approvePurchaseOrder(req: AuthenticatedRequest, id: number) {
    const po = await this.getPurchaseOrderById(req, id);
    if (po.is_locked) throw new Error('Purchase order is locked');
    return prisma.$transaction(async tx => {
      await tx.fnb_purchase_order.update({
        where: { id },
        data: { status: 'approved', is_locked: true },
      });
      await tx.fnb_purchase_order_history.create({
        data: {
          purchase_order_id: id,
          action: 'approved',
          payload: { at: new Date().toISOString() } as Prisma.InputJsonValue,
        },
      });
      return tx.fnb_purchase_order.findFirst({
        where: { id },
        include: { items: { where: { is_deleted: false } } },
      });
    });
  }

  async getPurchaseOrderHistory(req: AuthenticatedRequest, id: number) {
    await this.getPurchaseOrderById(req, id);
    return prisma.fnb_purchase_order_history.findMany({
      where: { purchase_order_id: id },
      orderBy: { created_at: 'desc' },
    });
  }

  async listInvoices(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnb_invoice.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      include: { items: { where: { is_deleted: false } } },
      orderBy: { id: 'desc' },
    });
  }

  async createInvoice(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    const linesRaw = body['lines'];
    if (!Array.isArray(linesRaw) || linesRaw.length === 0) {
      throw new Error('Body must include a non-empty lines array');
    }
    let total = body['total_amount'] != null ? num(body['total_amount']) : 0;
    const lineTotals: number[] = [];
    for (const line of linesRaw) {
      const row = line as Record<string, unknown>;
      const qty = num(row['quantity']);
      const unit = num(row['unit_price']);
      lineTotals.push(row['line_total'] != null ? num(row['line_total']) : qty * unit);
    }
    if (!total) total = lineTotals.reduce((a, b) => a + b, 0);

    return prisma.$transaction(async tx => {
      const inv = await tx.fnb_invoice.create({
        data: {
          organization_id,
          business_unit_id: body['business_unit_id'] != null ? num(body['business_unit_id']) : businessUnitIdOrNull(req),
          vendor_id: body['vendor_id'] != null ? num(body['vendor_id']) : null,
          invoice_number: body['invoice_number'] != null ? String(body['invoice_number']) : null,
          invoice_date: body['invoice_date'] != null ? new Date(String(body['invoice_date'])) : null,
          total_amount: total,
          currency_code: body['currency_code'] != null ? String(body['currency_code']) : null,
          status: body['status'] != null ? String(body['status']) : null,
          is_active: true,
          is_deleted: false,
        },
      });
      let i = 0;
      for (const line of linesRaw) {
        const row = line as Record<string, unknown>;
        const qty = num(row['quantity']);
        const unit = num(row['unit_price']);
        await tx.fnb_invoice_item.create({
          data: {
            invoice_id: inv.id,
            description: row['description'] != null ? String(row['description']) : null,
            quantity: qty,
            unit_price: unit,
            line_total: lineTotals[i]!,
            meta: row['meta'] != null ? (row['meta'] as Prisma.InputJsonValue) : undefined,
            is_active: true,
            is_deleted: false,
          },
        });
        i += 1;
      }
      return tx.fnb_invoice.findFirst({
        where: { id: inv.id },
        include: { items: { where: { is_deleted: false } } },
      });
    });
  }

  async getInvoiceById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_invoice.findFirst({
      where: { id, organization_id, is_deleted: false },
      include: { items: { where: { is_deleted: false } }, vendor: true },
    });
    if (!row) throw new Error('Invoice was not found');
    return row;
  }

  async updateInvoice(req: AuthenticatedRequest, id: number) {
    await this.getInvoiceById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.$transaction(async tx => {
      await tx.fnb_invoice.update({
        where: { id },
        data: {
          vendor_id:
            body['vendor_id'] !== undefined ? (body['vendor_id'] == null ? null : num(body['vendor_id'])) : undefined,
          invoice_number:
            body['invoice_number'] !== undefined
              ? body['invoice_number'] == null
                ? null
                : String(body['invoice_number'])
              : undefined,
          invoice_date:
            body['invoice_date'] !== undefined
              ? body['invoice_date'] == null
                ? null
                : new Date(String(body['invoice_date']))
              : undefined,
          total_amount: body['total_amount'] !== undefined ? num(body['total_amount']) : undefined,
          currency_code:
            body['currency_code'] !== undefined
              ? body['currency_code'] == null
                ? null
                : String(body['currency_code'])
              : undefined,
          status: body['status'] !== undefined ? (body['status'] == null ? null : String(body['status'])) : undefined,
          business_unit_id:
            body['business_unit_id'] !== undefined
              ? body['business_unit_id'] == null
                ? null
                : num(body['business_unit_id'])
              : undefined,
        },
      });
      if (Array.isArray(body['lines'])) {
        await tx.fnb_invoice_item.updateMany({ where: { invoice_id: id }, data: { is_deleted: true, is_active: false } });
        let sum = 0;
        for (const line of body['lines']) {
          const row = line as Record<string, unknown>;
          const qty = num(row['quantity']);
          const unit = num(row['unit_price']);
          const lt = row['line_total'] != null ? num(row['line_total']) : qty * unit;
          sum += lt;
          await tx.fnb_invoice_item.create({
            data: {
              invoice_id: id,
              description: row['description'] != null ? String(row['description']) : null,
              quantity: qty,
              unit_price: unit,
              line_total: lt,
              meta: row['meta'] != null ? (row['meta'] as Prisma.InputJsonValue) : undefined,
              is_active: true,
              is_deleted: false,
            },
          });
        }
        if (body['total_amount'] === undefined) {
          await tx.fnb_invoice.update({ where: { id }, data: { total_amount: sum } });
        }
      }
      return tx.fnb_invoice.findFirst({
        where: { id },
        include: { items: { where: { is_deleted: false } } },
      });
    });
  }
}
