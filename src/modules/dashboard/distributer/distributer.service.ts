import { prisma } from '../../../config/prisma';
import type { DistributorPayload } from './distributer.types';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { getPaginationOptions } from '@/utils/pagination';

export class DistributerService {
  async getAll(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'location' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'name', field: 'name' },
        { key: 'created_at', field: 'created_at' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.distributor,
    });

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    const [rows, total] = await Promise.all([
      prisma.distributor.findMany({
        skip,
        take,
        where,
        orderBy,
      }),
      prisma.distributor.count({ where }),
    ]);

    const data = rows.map(d => ({
      id: d.id,
      name: d.name,
      location: d.location,
      contact_name: d.contact_name,
      contact_email: d.contact_email,
      contact_phone: d.contact_phone,
      is_active: d.is_active,
      created_at: d.created_at,
    }));

    return { data, total };
  }

    async getById(id: number) {
    const distributor = await prisma.distributor.findFirst({
      where: { id: id, is_deleted: false },
      include: {
        settings: {
          where: { is_deleted: false },
        },
      },
    });

    if (!distributor) {
      throw new Error('Distributor not found');
    }

    // Group settings rows back into integrations keyed by BU + api creds + dates
    const map = new Map<
      string,
      {
        business_unit_id: number;
        api_key: string;
        api_secret: string;
        is_active: boolean;
        start_date: string | null;
        end_date: string | null;
        product_ids: Set<number>;
        sales_channel_ids: Set<number>;
        settings?: any;
      }
    >();

    for (const row of distributor.settings) {
      const key = [
        row.business_unit_id,
        row.api_key,
        row.api_secret,
        row.start_date ? row.start_date.toISOString().slice(0, 10) : '',
        row.end_date ? row.end_date.toISOString().slice(0, 10) : '',
      ].join('|');

      if (!map.has(key)) {
        map.set(key, {
          business_unit_id: row.business_unit_id,
          api_key: row.api_key,
          api_secret: row.api_secret,
          is_active: row.is_active,
          start_date: row.start_date ? row.start_date.toISOString().slice(0, 10) : null,
          end_date: row.end_date ? row.end_date.toISOString().slice(0, 10) : null,
          product_ids: new Set<number>(),
          sales_channel_ids: new Set<number>(),
          settings: row.settings ?? undefined,
        });
      }

      const entry = map.get(key)!;
      entry.product_ids.add(row.product_id);
      entry.sales_channel_ids.add(row.sale_channel_id);
    }

    const integrations = Array.from(map.values()).map(i => ({
      business_unit_id: i.business_unit_id,
      product_ids: Array.from(i.product_ids),
      sales_channel_ids: Array.from(i.sales_channel_ids),
      api_key: i.api_key,
      api_secret: i.api_secret,
      is_active: i.is_active,
      start_date: i.start_date,
      end_date: i.end_date,
      settings: i.settings,
    }));

    const payload: DistributorPayload & { id: number } = {
      id: distributor.id,
      name: distributor.name,
      location: distributor.location ?? undefined,
      contact_name: distributor.contact_name ?? undefined,
      contact_email: distributor.contact_email ?? undefined,
      contact_phone: distributor.contact_phone ?? undefined,
      is_active: distributor.is_active,
      notes: distributor.notes ?? undefined,
      integrations,
    };

    return payload;
  }

  async create(payload: DistributorPayload) {
    return prisma.$transaction(async tx => {
      const distributor = await tx.distributor.create({
        data: {
          name: payload.name,
          location: payload.location ?? null,
          contact_name: payload.contact_name ?? null,
          contact_email: payload.contact_email ?? null,
          contact_phone: payload.contact_phone ?? null,
          notes: payload.notes ?? null,
          is_active: payload.is_active ?? true,
          is_deleted: false,
        },
      });

      const settingsRows: any[] = [];

      for (const integration of payload.integrations || []) {
        const {
          business_unit_id,
          product_ids = [],
          sales_channel_ids = [],
          api_key,
          api_secret,
          is_active = true,
          start_date,
          end_date,
          settings,
        } = integration;

        for (const productId of product_ids) {
          for (const saleChannelId of sales_channel_ids) {
            settingsRows.push({
              distributor_id: distributor.id,
              business_unit_id,
              product_id: productId,
              sale_channel_id: saleChannelId,
              api_key,
              api_secret,
              is_active,
              start_date: start_date ? new Date(start_date) : null,
              end_date: end_date ? new Date(end_date) : null,
              settings: settings ?? null,
              is_deleted: false,
            });
          }
        }
      }

      if (settingsRows.length > 0) {
        await tx.distributor_setting.createMany({ data: settingsRows, skipDuplicates: true });
      }

      return distributor;
    });
  }

  async update(id: number, payload: DistributorPayload) {
    return prisma.$transaction(async tx => {
      const existing = await tx.distributor.findFirst({
        where: { id: id, is_deleted: false },
      });
      if (!existing) throw new Error('Distributor not found');

      const distributor = await tx.distributor.update({
        where: { id: id },
        data: {
          name: payload.name,
          location: payload.location ?? null,
          contact_name: payload.contact_name ?? null,
          contact_email: payload.contact_email ?? null,
          contact_phone: payload.contact_phone ?? null,
          notes: payload.notes ?? null,
          is_active: payload.is_active ?? true,
        },
      });

      // Soft delete old settings
      await tx.distributor_setting.updateMany({
        where: { distributor_id: id, is_deleted: false, is_active: true },
        data: { is_deleted: true, is_active: false },
      });

      const settingsRows: any[] = [];

      for (const integration of payload.integrations || []) {
        const {
          business_unit_id,
          product_ids = [],
          sales_channel_ids = [],
          api_key,
          api_secret,
          is_active = true,
          start_date,
          end_date,
          settings,
        } = integration;

        for (const productId of product_ids) {
          for (const saleChannelId of sales_channel_ids) {
            settingsRows.push({
              distributor_id: id,
              business_unit_id,
              product_id: productId,
              sale_channel_id: saleChannelId,
              api_key,
              api_secret,
              is_active,
              start_date: start_date ? new Date(start_date) : null,
              end_date: end_date ? new Date(end_date) : null,
              settings: settings ?? null,
              is_deleted: false,
            });
          }
        }
      }

      if (settingsRows.length > 0) {
        await tx.distributor_setting.createMany({ data: settingsRows, skipDuplicates: true });
      }

      return distributor;
    });
  }

  async delete(id: number) {
    return prisma.$transaction(async tx => {
      const distributor = await tx.distributor.update({
        where: { id: id },
        data: { is_deleted: true, is_active: false },
      });

      await tx.distributor_setting.updateMany({
        where: { distributor_id: id, is_deleted: false, is_active: true },
        data: { is_deleted: true, is_active: false },
      });

      return distributor;
    });
  }
}


