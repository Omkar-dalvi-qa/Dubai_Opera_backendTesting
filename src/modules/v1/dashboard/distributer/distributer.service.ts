import { prisma } from '@/config/prisma';
import type { DistributorPayload } from './distributer.types';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { getPaginationOptions } from '@/utils/pagination';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import moment from 'moment-timezone';
import type { SalesChannelSettings } from '../sale-channel/sale-channel.types';
import { JsonObject } from '@prisma/client/runtime/client';
import type { Prisma } from '@prisma/client';

export class DistributerService {
  private async isDetIntegrationActive(organizationId: number): Promise<boolean> {
    const integration = await prisma.integration.findFirst({
      where: {
        organization_id: organizationId,
        is_deleted: false,
        title: { equals: 'DET' },
        is_active: true,
      },
      select: { id: true },
    });
    return Boolean(integration);
  }

  private normalizeDetSellerCode(
    detSellerCode: string | null | undefined,
    detActive: boolean,
  ): string | null {
    if (!detActive) {
      return null;
    }
    const trimmed = detSellerCode?.trim();
    return trimmed ? trimmed : null;
  }

  // private ensureIntegrationGroupId(settings: any | null | undefined): {
  //   groupId: string;
  //   settings: any;
  // } {
  //   const s: any = settings && typeof settings === 'object' ? { ...(settings as any) } : {};
  //   const existing =
  //     typeof s._integration_group_id === 'string' ? s._integration_group_id.trim() : '';
  //   const groupId =
  //     existing ||
  //     (typeof crypto.randomUUID === 'function'
  //       ? crypto.randomUUID()
  //       : crypto.randomBytes(16).toString('hex'));
  //   s._integration_group_id = groupId;
  //   return { groupId, settings: s };
  // }

  private getExternalJwtSecret(): string {
    const secret = process.env['EXTERNAL_JWT_SECRET'] || process.env['JWT_SECRET'];
    if (!secret) {
      throw new Error('External JWT secret is not configured');
    }
    return secret;
  }

  /**
   * Drop this distributor from `event_pricing_sale_channel.distributor_ids` for any
   * `event_pricing` whose `product_id` is not in `allowedProductIds`.
   * When `allowedProductIds` is empty, strips the id from every matching sale-channel row.
   */
  private async stripDistributorFromEventPricingOutsideProducts(
    tx: Prisma.TransactionClient,
    distributorId: number,
    allowedProductIds: number[],
  ): Promise<void> {
    const allowed = new Set(
      (allowedProductIds ?? [])
        .map(n => Number(n))
        .filter((n): n is number => Number.isFinite(n) && n > 0),
    );
    const allowedList = [...allowed];

    const rows = await tx.event_pricing_sale_channel.findMany({
      where: {
        is_deleted: false,
        distributor_ids: { array_contains: [distributorId] },
        event_pricing: {
          is_deleted: false,
          ...(allowedList.length > 0 ? { product_id: { notIn: allowedList } } : {}),
        },
      },
      select: { id: true, distributor_ids: true },
    });

    for (const row of rows) {
      const next = (Array.isArray(row.distributor_ids) ? row.distributor_ids : []).filter(
        (d): d is number => Number.isFinite(d) && d !== distributorId,
      );
      if (next.length === (Array.isArray(row.distributor_ids) ? row.distributor_ids.length : 0))
        continue;
      await tx.event_pricing_sale_channel.update({
        where: { id: row.id },
        data: { distributor_ids: { set: next } },
      });
    }
  }

  private generateExternalJwt(distributorId: number, timestamp: number = Date.now()): string {
    const secret = this.getExternalJwtSecret();
    // Non-expiry token (no expiresIn)
    const jti =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : crypto.randomBytes(16).toString('hex');
    return jwt.sign({ distributor_id: distributorId, timestamp, jti }, secret);
  }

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

    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    const [rows, total] = await Promise.all([
      prisma.distributor.findMany({
        skip: query.is_all ? undefined : skip,
        take: query.is_all ? undefined : take,
        where,
        orderBy,
      }),
      prisma.distributor.count({ where }),
    ]);

    const dataToSend = query.is_all
      ? rows
      : {
          pageHeader: {
            title: 'Distributers',
            key: 'distributers',
            showSearch: true,
            showAdd: true,
            addType: 'page', // drawer,modal,page
            // showDateRangeFilter: true,
            filterBy: [
              {
                key: 'is_active',
                label: 'Status',
                type: 'boolean',
                options: [
                  {
                    label: 'Active',
                    value: true,
                  },
                  {
                    label: 'Inactive',
                    value: false,
                  },
                ],
              },
            ],
          },
          tableHeader: [
            {
              key: 'name',
              title: 'Name',
              type: 'text',
              width: 200,
              sortable: true,
            },
            {
              key: 'location',
              title: 'Location',
              type: 'text',
              width: 150,
              sortable: false,
            },
            {
              key: 'contact_phone',
              title: 'Contact Phone',
              type: 'text',
              width: 150,
              sortable: false,
            },
            {
              key: 'contact_email',
              title: 'Contact Email',
              type: 'text',
              width: 150,
              sortable: false,
            },
            // {
            //   key: 'is_active',
            //   title: 'Active',
            //   type: 'boolean',
            //   width: 100,
            //   sortable: true,
            // },
          ],
          data: rows,
        };

    return { data: dataToSend, total };
  }

  async getById(id: number) {
    const distributor = await prisma.distributor.findFirst({
      where: { id: id, is_deleted: false },
      include: {
        distributorBusinessUnits: true,
        distributorProducts: true,
      },
    });

    if (!distributor) {
      throw new Error('Distributor was not found');
    }

    // Group settings rows back into integrations keyed by a per-integration group id.
    // This allows multiple integration rows to share the same token (api_secret) and still remain separate rows in UI.
    // const map = new Map<
    //   string,
    //   {
    //     business_unit_id: number;
    //     api_key: string;
    //     api_secret: string;
    //     is_active: boolean;
    //     start_date: string | null;
    //     end_date: string | null;
    //     product_ids: Set<number>;
    //     sales_channel_ids: Set<number>;
    //     settings?: any;
    //   }
    // >();

    // for (const row of distributor.settings) {
    //   const groupId =
    //     row.settings &&
    //     typeof row.settings === 'object' &&
    //     typeof (row.settings as any)._integration_group_id === 'string'
    //       ? String((row.settings as any)._integration_group_id)
    //       : null;

    //   // Fallback for legacy rows without group id
    //   const key =
    //     groupId ??
    //     [
    //       row.business_unit_id,
    //       row.api_key,
    //       row.api_secret,
    //       row.start_date ? row.start_date.toISOString().slice(0, 10) : '',
    //       row.end_date ? row.end_date.toISOString().slice(0, 10) : '',
    //     ].join('|');

    //   if (!map.has(key)) {
    //     map.set(key, {
    //       business_unit_id: row.business_unit_id,
    //       api_key: row.api_key,
    //       api_secret: row.api_secret,
    //       is_active: row.is_active,
    //       start_date: row.start_date ? row.start_date.toISOString().slice(0, 10) : null,
    //       end_date: row.end_date ? row.end_date.toISOString().slice(0, 10) : null,
    //       product_ids: new Set<number>(),
    //       sales_channel_ids: new Set<number>(),
    //       settings: row.settings ?? undefined,
    //     });
    //   }

    //   const entry = map.get(key)!;
    //   entry.product_ids.add(row.product_id);
    //   entry.sales_channel_ids.add(row.sale_channel_id);
    // }

    // const integrations = Array.from(map.values()).map(i => ({
    //   business_unit_id: i.business_unit_id,
    //   product_ids: Array.from(i.product_ids),
    //   sales_channel_ids: Array.from(i.sales_channel_ids),
    //   api_key: i.api_key,
    //   api_secret: i.api_secret,
    //   is_active: i.is_active,
    //   start_date: i.start_date,
    //   end_date: i.end_date,
    //   settings: i.settings,
    // }));

    const payload: DistributorPayload & { id: number } = {
      id: distributor.id,
      name: distributor.name,
      location: distributor.location ?? undefined,
      contact_name: distributor.contact_name ?? undefined,
      contact_email: distributor.contact_email ?? undefined,
      contact_phone: distributor.contact_phone ?? undefined,
      contact_phone_country_code: distributor.contact_phone_country_code ?? undefined,
      is_active: distributor.is_active,
      notes: distributor.notes ?? undefined,
      det_seller_code: distributor.det_seller_code ?? null,

      business_unit_ids: distributor.distributorBusinessUnits.map(bu => bu.business_unit_id),
      product_ids: distributor.distributorProducts.map(p => p.product_id),
      // api_key: distributor.api_key,
      api_secret: distributor.api_secret ?? '',
      start_date: distributor.start_date
        ? moment(distributor.start_date).format('YYYY-MM-DD')
        : null,
      end_date: distributor.end_date ? moment(distributor.end_date).format('YYYY-MM-DD') : null,
      settings: distributor.settings_json
        ? (distributor.settings_json as SalesChannelSettings)
        : undefined,

      // integrations,
    };

    return payload;
  }

  async create(payload: DistributorPayload, organization_id: number) {
    const {
      name,
      location,
      contact_name,
      contact_email,
      contact_phone,
      contact_phone_country_code,
      notes,
      det_seller_code,
      is_active,
      business_unit_ids,
      product_ids: productIdsRaw,
      // api_key,
      api_secret,
      start_date,
      end_date,
      settings,
    } = payload;

    const existing = await prisma.distributor.findFirst({
      where: {
        name: payload.name,
        organization_id: organization_id,
      },
    });

    if (existing) {
      throw new Error('Distributor already exists');
    }

    const detActive = await this.isDetIntegrationActive(organization_id);
    const resolvedDetSellerCode = this.normalizeDetSellerCode(det_seller_code, detActive);

    const product_ids = productIdsRaw ?? [];

    const create = await prisma.$transaction(async tx => {
      const distributor = await tx.distributor.create({
        data: {
          name: name,
          location: location ?? null,
          contact_name: contact_name ?? null,
          contact_email: contact_email ?? null,
          contact_phone: contact_phone ?? null,
          contact_phone_country_code: contact_phone_country_code ?? null,
          notes: notes ?? null,
          det_seller_code: resolvedDetSellerCode,
          is_active: is_active ?? true,
          is_deleted: false,
          organization_id: organization_id,
          // api_key: api_key,
          start_date: start_date ? new Date(start_date) : null,
          end_date: end_date ? new Date(end_date) : null,
          settings_json: settings ? (settings as unknown as JsonObject) : undefined,
        },
      });

      await tx.distributor_business_unit.createMany({
        data: business_unit_ids.map(bu => ({
          distributor_id: distributor.id,
          business_unit_id: bu,
        })),
      });

      if (product_ids.length > 0) {
        await tx.distributor_products.createMany({
          data: product_ids.map(p => ({
            distributor_id: distributor.id,
            product_id: p,
          })),
        });
      }

      await this.stripDistributorFromEventPricingOutsideProducts(tx, distributor.id, product_ids);

      const finalSecret =
        api_secret && String(api_secret).trim().length > 0
          ? String(api_secret).trim()
          : this.generateExternalJwt(distributor.id, Date.now());

      await tx.distributor.update({
        where: { id: distributor.id },
        data: {
          api_secret: finalSecret,
        },
      });

      return distributor;
    });

    // const created = await prisma.$transaction(async tx => {
    //   const distributor = await tx.distributor.create({
    //     data: {
    //       name: payload.name,
    //       location: payload.location ?? null,
    //       contact_name: payload.contact_name ?? null,
    //       contact_email: payload.contact_email ?? null,
    //       contact_phone: payload.contact_phone ?? null,
    //       contact_phone_country_code: payload.contact_phone_country_code ?? null,
    //       notes: payload.notes ?? null,
    //       is_active: payload.is_active ?? true,
    //       is_deleted: false,
    //       organization_id: organization_id,
    //     },
    //   });

    //   const settingsRows: any[] = [];

    //   for (const integration of payload.integrations || []) {
    //     const {
    //       business_unit_id,
    //       product_ids = [],
    //       sales_channel_ids = [],
    //       api_key,
    //       api_secret,
    //       is_active = true,
    //       start_date,
    //       end_date,
    //       settings,
    //     } = integration;

    //     const { settings: normalizedSettings } = this.ensureIntegrationGroupId(settings);
    //     const finalSecret =
    //       api_secret && String(api_secret).trim().length > 0
    //         ? String(api_secret).trim()
    //         : this.generateExternalJwt(distributor.id, api_key);

    //     for (const productId of product_ids) {
    //       for (const saleChannelId of sales_channel_ids) {
    //         settingsRows.push({
    //           distributor_id: distributor.id,
    //           business_unit_id,
    //           product_id: productId,
    //           sale_channel_id: saleChannelId,
    //           api_key,
    //           api_secret: finalSecret,
    //           is_active,
    //           start_date: start_date ? new Date(start_date) : null,
    //           end_date: end_date ? new Date(end_date) : null,
    //           settings: normalizedSettings ?? null,
    //           is_deleted: false,
    //         });
    //       }
    //     }
    //   }

    //   if (settingsRows.length > 0) {
    //     await tx.distributor_setting.createMany({ data: settingsRows, skipDuplicates: true });
    //   }

    //   return distributor;
    // });

    // Return full payload (includes generated api_secret JWT in integrations)
    return this.getById(create.id);
  }

  async update(id: number, payload: DistributorPayload) {
    console.log('Updating distributer with payload:', payload);
    const updated = await prisma.$transaction(async tx => {
      const existing = await tx.distributor.findFirst({
        where: { id: id, is_deleted: false },
      });
      if (!existing) throw new Error('Distributor was not found');

      const shouldRefreshToken = payload.refresh_token === true;
      const organizationId = existing.organization_id;
      const detActive =
        organizationId != null ? await this.isDetIntegrationActive(organizationId) : false;
      const resolvedDetSellerCode = this.normalizeDetSellerCode(payload.det_seller_code, detActive);

      const update = await prisma.$transaction(async tx => {
        const distributor = await tx.distributor.update({
          where: { id: id },
          data: {
            name: payload.name,
            location: payload.location ?? null,
            contact_name: payload.contact_name ?? null,
            contact_email: payload.contact_email ?? null,
            contact_phone: payload.contact_phone ?? null,
            contact_phone_country_code: payload.contact_phone_country_code ?? null,
            notes: payload.notes ?? null,
            det_seller_code: resolvedDetSellerCode,
            is_active: payload.is_active ?? true,
            start_date: payload.start_date ? new Date(payload.start_date) : null,
            end_date: payload.end_date ? new Date(payload.end_date) : null,
            settings_json: payload.settings
              ? (payload.settings as unknown as JsonObject)
              : undefined,
            // api_key: payload.api_key,
            api_secret: payload.api_secret,
          },
        });

        await tx.distributor_business_unit.deleteMany({
          where: { distributor_id: id },
        });

        const existingProductRows = await tx.distributor_products.findMany({
          where: { distributor_id: id },
          select: { product_id: true },
        });
        const preservedProductIds = existingProductRows.map(r => r.product_id);
        const resolvedProductIds =
          payload.product_ids !== undefined ? payload.product_ids : preservedProductIds;

        await tx.distributor_products.deleteMany({
          where: { distributor_id: id },
        });

        await tx.distributor_business_unit.createMany({
          data: payload.business_unit_ids.map(bu => ({
            distributor_id: id,
            business_unit_id: bu,
          })),
        });

        if (resolvedProductIds.length > 0) {
          await tx.distributor_products.createMany({
            data: resolvedProductIds.map(p => ({
              distributor_id: id,
              product_id: p,
            })),
          });
        }

        await this.stripDistributorFromEventPricingOutsideProducts(tx, id, resolvedProductIds);

        const finalSecret = shouldRefreshToken
          ? this.generateExternalJwt(id, Date.now())
          : existing.api_secret;

        await tx.distributor.update({
          where: { id: id },
          data: {
            api_secret: finalSecret,
          },
        });

        return distributor;
      });

      // Capture existing tokens for legacy matching (BU + api_key + dates) AND for stable matching by group id.
      // const existingSettings = await tx.distributor_setting.findMany({
      //   where: { distributor_id: id },
      //   select: {
      //     business_unit_id: true,
      //     api_key: true,
      //     api_secret: true,
      //     start_date: true,
      //     end_date: true,
      //     settings: true,
      //   },
      // });
      // const existingSecretByIntegrationKey = new Map<string, string>();
      // const existingSecretByGroupId = new Map<string, string>();
      // for (const row of existingSettings) {
      //   const key = [
      //     row.business_unit_id,
      //     row.api_key,
      //     row.start_date ? row.start_date.toISOString().slice(0, 10) : '',
      //     row.end_date ? row.end_date.toISOString().slice(0, 10) : '',
      //   ].join('|');
      //   if (!existingSecretByIntegrationKey.has(key) && row.api_secret) {
      //     existingSecretByIntegrationKey.set(key, row.api_secret);
      //   }

      //   const groupId =
      //     row.settings &&
      //     typeof row.settings === 'object' &&
      //     typeof (row.settings as any)._integration_group_id === 'string'
      //       ? String((row.settings as any)._integration_group_id)
      //       : null;
      //   if (groupId && row.api_secret && !existingSecretByGroupId.has(groupId)) {
      //     existingSecretByGroupId.set(groupId, row.api_secret);
      //   }
      // }

      // const distributor = await tx.distributor.update({
      //   where: { id: id },
      //   data: {
      //     name: payload.name,
      //     location: payload.location ?? null,
      //     contact_name: payload.contact_name ?? null,
      //     contact_email: payload.contact_email ?? null,
      //     contact_phone: payload.contact_phone ?? null,
      //     contact_phone_country_code: payload.contact_phone_country_code ?? null,
      //     notes: payload.notes ?? null,
      //     is_active: payload.is_active ?? true,
      //   },
      // });

      // // Remove all existing settings for this distributor before inserting new ones
      // await tx.distributor_setting.deleteMany({
      //   where: { distributor_id: id },
      // });

      // const settingsRows: any[] = [];

      // for (const integration of payload.integrations || []) {
      //   const {
      //     business_unit_id,
      //     product_ids = [],
      //     sales_channel_ids = [],
      //     api_key,
      //     api_secret,
      //     refresh_token,
      //     is_active = true,
      //     start_date,
      //     end_date,
      //     settings,
      //   } = integration;

      //   const integrationKey = [
      //     business_unit_id,
      //     api_key,
      //     start_date ? String(start_date).slice(0, 10) : '',
      //     end_date ? String(end_date).slice(0, 10) : '',
      //   ].join('|');

      //   const { groupId, settings: normalizedSettings } = this.ensureIntegrationGroupId(settings);
      //   const existingSecret =
      //     existingSecretByGroupId.get(groupId) ??
      //     existingSecretByIntegrationKey.get(integrationKey);

      //   const shouldRefreshThisIntegration = shouldRefreshAllTokens || refresh_token === true;

      //   const providedSecret =
      //     api_secret && String(api_secret).trim().length > 0 ? String(api_secret).trim() : null;

      //   const finalSecret = shouldRefreshThisIntegration
      //     ? this.generateExternalJwt(id, api_key)
      //     : providedSecret
      //       ? providedSecret
      //       : (existingSecret ?? this.generateExternalJwt(id, api_key));

      //   for (const productId of product_ids) {
      //     for (const saleChannelId of sales_channel_ids) {
      //       settingsRows.push({
      //         distributor_id: id,
      //         business_unit_id,
      //         product_id: productId,
      //         sale_channel_id: saleChannelId,
      //         api_key,
      //         api_secret: finalSecret,
      //         is_active,
      //         start_date: start_date ? new Date(start_date) : null,
      //         end_date: end_date ? new Date(end_date) : null,
      //         settings: normalizedSettings ?? null,
      //         is_deleted: false,
      //       });
      //     }
      //   }
      // }

      // if (settingsRows.length > 0) {
      //   await tx.distributor_setting.createMany({ data: settingsRows, skipDuplicates: true });
      // }

      return update;
    });

    // Return full payload (includes generated api_secret JWT in integrations)
    return this.getById(updated.id);
  }

  async delete(id: number) {
    return prisma.$transaction(async tx => {
      const distributor = await tx.distributor.update({
        where: { id: id },
        data: { is_deleted: true, is_active: false },
      });

      // Hard delete all settings for this distributor
      // await tx.distributor_setting.deleteMany({
      //   where: { distributor_id: id },
      // });

      return distributor;
    });
  }

  async deleteBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    let count = 0;
    await prisma.$transaction(async tx => {
      for (const id of ids) {
        const existing = await tx.distributor.findFirst({
          where: { id, is_deleted: false },
        });
        if (!existing) continue;

        await tx.distributor.update({
          where: { id },
          data: { is_deleted: true, is_active: false },
        });

        // await tx.distributor_setting.deleteMany({
        //   where: { distributor_id: id },
        // });
        count += 1;
      }
    });

    return { count };
  }
}
