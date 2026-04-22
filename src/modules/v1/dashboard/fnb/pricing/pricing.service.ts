import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { businessUnitIdOrNull, organizationId } from '../fnb-scope';

export class FnbPricingService {
  async updateCostPrice(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_item_cost_price.findFirst({
      where: { id, organization_id, is_deleted: false },
    });
    if (!row) throw new Error('Cost price was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_item_cost_price.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        cost_price: body['cost_price'] !== undefined ? Number(body['cost_price']) : undefined,
        currency_code:
          body['currency_code'] !== undefined
            ? body['currency_code'] == null
              ? null
              : String(body['currency_code'])
            : undefined,
        effective_from:
          body['effective_from'] !== undefined
            ? body['effective_from'] == null
              ? null
              : new Date(String(body['effective_from']))
            : undefined,
        effective_to:
          body['effective_to'] !== undefined
            ? body['effective_to'] == null
              ? null
              : new Date(String(body['effective_to']))
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async listRateCards(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnb_rate_card.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: { id: 'desc' },
    });
  }

  async createRateCard(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_rate_card.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getRateCardById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_rate_card.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Rate card was not found');
    return row;
  }

  async updateRateCard(req: AuthenticatedRequest, id: number) {
    await this.getRateCardById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_rate_card.update({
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
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async putRateCardSplits(req: AuthenticatedRequest, rateCardId: number) {
    await this.getRateCardById(req, rateCardId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    return prisma.$transaction(async tx => {
      await tx.fnb_rate_card_split.updateMany({
        where: { rate_card_id: rateCardId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        await tx.fnb_rate_card_split.create({
          data: {
            rate_card_id: rateCardId,
            label: row['label'] != null ? String(row['label']) : null,
            split_percent: row['split_percent'] != null ? Number(row['split_percent']) : null,
            sort_order: row['sort_order'] != null ? Number(row['sort_order']) : 0,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnb_rate_card_split.findMany({
        where: { rate_card_id: rateCardId, is_deleted: false },
        orderBy: { sort_order: 'asc' },
      });
    });
  }

  async listPrices(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const g = (k: string) => {
      const v = q[k];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const itemId = g('item_id');
    const rateCardId = g('rate_card_id');
    const qBu = g('business_unit_id');
    const bu =
      qBu != null && qBu !== '' && Number.isFinite(Number(qBu)) ? Number(qBu) : businessUnitIdOrNull(req);
    return prisma.fnb_price.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(itemId != null && itemId !== '' ? { item_id: Number(itemId) } : {}),
        ...(rateCardId != null && rateCardId !== '' ? { rate_card_id: Number(rateCardId) } : {}),
        ...(bu != null && Number.isFinite(bu) ? { business_unit_id: bu } : {}),
      },
      orderBy: { id: 'desc' },
    });
  }

  async createPrice(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    const item_id = Number(body['item_id']);
    const item = await prisma.fnb_item.findFirst({
      where: { id: item_id, organization_id, is_deleted: false },
    });
    if (!item) throw new Error('Item was not found');
    if (body['rate_card_id'] != null) {
      const rc = await prisma.fnb_rate_card.findFirst({
        where: { id: Number(body['rate_card_id']), organization_id, is_deleted: false },
      });
      if (!rc) throw new Error('Rate card was not found');
    }
    return prisma.fnb_price.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        rate_card_id: body['rate_card_id'] != null ? Number(body['rate_card_id']) : null,
        item_id,
        base_price: Number(body['base_price']),
        tax_inclusive: body['tax_inclusive'] === true,
        currency_code: body['currency_code'] != null ? String(body['currency_code']) : null,
        effective_from: body['effective_from'] != null ? new Date(String(body['effective_from'])) : null,
        effective_to: body['effective_to'] != null ? new Date(String(body['effective_to'])) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getPriceById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_price.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Price was not found');
    return row;
  }

  async updatePrice(req: AuthenticatedRequest, id: number) {
    await this.getPriceById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_price.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        rate_card_id:
          body['rate_card_id'] !== undefined
            ? body['rate_card_id'] == null
              ? null
              : Number(body['rate_card_id'])
            : undefined,
        base_price: body['base_price'] !== undefined ? Number(body['base_price']) : undefined,
        tax_inclusive: body['tax_inclusive'] !== undefined ? Boolean(body['tax_inclusive']) : undefined,
        currency_code:
          body['currency_code'] !== undefined
            ? body['currency_code'] == null
              ? null
              : String(body['currency_code'])
            : undefined,
        effective_from:
          body['effective_from'] !== undefined
            ? body['effective_from'] == null
              ? null
              : new Date(String(body['effective_from']))
            : undefined,
        effective_to:
          body['effective_to'] !== undefined
            ? body['effective_to'] == null
              ? null
              : new Date(String(body['effective_to']))
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async getPriceAdditions(req: AuthenticatedRequest, priceId: number) {
    await this.getPriceById(req, priceId);
    return prisma.fnb_price_addition_setting.findMany({
      where: { price_id: priceId, is_deleted: false },
      orderBy: { sort_order: 'asc' },
    });
  }

  async putPriceAdditions(req: AuthenticatedRequest, priceId: number) {
    await this.getPriceById(req, priceId);
    const rows = (req.body as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) throw new Error('Body must include rows array');
    return prisma.$transaction(async tx => {
      await tx.fnb_price_addition_setting.updateMany({
        where: { price_id: priceId },
        data: { is_deleted: true, is_active: false },
      });
      for (const r of rows) {
        const row = r as Record<string, unknown>;
        await tx.fnb_price_addition_setting.create({
          data: {
            price_id: priceId,
            charge_code: row['charge_code'] != null ? String(row['charge_code']) : null,
            label: row['label'] != null ? String(row['label']) : null,
            amount: Number(row['amount']),
            is_percent: row['is_percent'] === true,
            sort_order: row['sort_order'] != null ? Number(row['sort_order']) : 0,
            is_active: row['is_active'] !== false,
            is_deleted: false,
          },
        });
      }
      return tx.fnb_price_addition_setting.findMany({
        where: { price_id: priceId, is_deleted: false },
        orderBy: { sort_order: 'asc' },
      });
    });
  }

  async listDynamicPricing(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const bu = businessUnitIdOrNull(req);
    return prisma.fnb_dynamic_pricing.findMany({
      where: { organization_id, is_deleted: false, ...(bu != null ? { business_unit_id: bu } : {}) },
      orderBy: [{ priority: 'desc' }, { id: 'desc' }],
    });
  }

  async createDynamicPricing(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    if (body['item_id'] != null) {
      const it = await prisma.fnb_item.findFirst({
        where: { id: Number(body['item_id']), organization_id, is_deleted: false },
      });
      if (!it) throw new Error('Item was not found');
    }
    return prisma.fnb_dynamic_pricing.create({
      data: {
        organization_id,
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : businessUnitIdOrNull(req),
        item_id: body['item_id'] != null ? Number(body['item_id']) : null,
        rule_name: String(body['rule_name'] ?? ''),
        rule_json: body['rule_json'] as Prisma.InputJsonValue,
        priority: body['priority'] != null ? Number(body['priority']) : 0,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateDynamicPricing(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_dynamic_pricing.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Dynamic pricing rule was not found');
    const body = req.body as Record<string, unknown>;
    if (body['item_id'] !== undefined && body['item_id'] != null) {
      const it = await prisma.fnb_item.findFirst({
        where: { id: Number(body['item_id']), organization_id, is_deleted: false },
      });
      if (!it) throw new Error('Item was not found');
    }
    return prisma.fnb_dynamic_pricing.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        item_id:
          body['item_id'] !== undefined ? (body['item_id'] == null ? null : Number(body['item_id'])) : undefined,
        rule_name: body['rule_name'] !== undefined ? String(body['rule_name']) : undefined,
        rule_json:
          body['rule_json'] === undefined
            ? undefined
            : (body['rule_json'] as Prisma.InputJsonValue),
        priority: body['priority'] !== undefined ? Number(body['priority']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }
}
