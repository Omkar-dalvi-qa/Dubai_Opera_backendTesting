// import { screen } from './../../../../../node_modules/.prisma/client/index.d';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import { VoucherPromotionService } from '../voucherPromotion/voucher-promotion.service';
import {
  formatTimeToString,
  isBusinessUnitUser,
  isLocationUser,
  isOrganizationUser,
  isSubLocationUser,
  resolveUniqueSlug,
  slugify,
} from '@/utils/commonFunctions';
import {
  CreateProductPayload,
  DetPerformanceSyncResponse,
  EventCastAndCrewPayload,
  EventConfigPayload,
  ScheduleSaleChannelOverridePayload,
  EventGalleryPayload,
  EventOrganiserPayload,
  EventPresenterPayload,
  EventTimelinePayload,
  ProductAddonScheduleStockEntry,
  EventAddonSortEntry,
  ProductTranslationPayload,
  UpdateProductPayload,
} from './products.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { detService, DetApiError } from '@/utils/det.service';
import { CreateVoucherPromotionPayloadForDet } from '../voucherPromotion/voucher-promotion.types';
import moment from 'moment';
import { getEventAddonSoldQuantitiesByKey } from '@/utils/event-addon-sold-quantity.helper';
import {
  assertScheduleLayoutChangeAllowed,
  eventHasBookings,
  getEventScheduleIdsWithBookings,
  getEventScheduleIdsWithSeatLayoutBookings,
  layoutHasBookingsOnProduct,
  productHasAnyBookings,
  scheduleHasBookings,
  scheduleHasSeatLayoutBookings,
} from '@/utils/event-booking-done.helper';
import { SbLayoutService } from '../seat-layout/sb-layout.service';

export class ProductService {
  private readonly sbLayoutService = new SbLayoutService();

  /**
   * When an unassigned screen layout (`product_id` null) is linked to an event, clone
   * seats + geometry with `product_id` and label `{layout} + {event name}`.
   * Layouts that already have any `product_id` are never duplicated.
   */
  private async ensureLayoutOwnedByEventProduct(
    productId: number,
    layoutId: number,
    eventName: string,
    defaultLayoutIdForBooking?: number | null,
  ): Promise<{
    layoutId: number;
    duplicatedFrom: number | null;
    screenId: number | null;
  }> {
    const row = await prisma.screen_layout.findFirst({
      where: { id: layoutId, is_deleted: false },
      select: { product_id: true, screen_id: true },
    });
    if (!row) {
      throw new Error('Screen layout was not found');
    }
    if (row.product_id != null) {
      return { layoutId, duplicatedFrom: null, screenId: row.screen_id };
    }
    const layoutBooked = await layoutHasBookingsOnProduct(
      prisma,
      productId,
      layoutId,
      defaultLayoutIdForBooking ?? layoutId,
    );
    if (layoutBooked) {
      return { layoutId, duplicatedFrom: null, screenId: row.screen_id };
    }
    const newId = await this.sbLayoutService.duplicateLayoutForEventProduct(
      layoutId,
      productId,
      eventName,
    );
    const newRow = await prisma.screen_layout.findFirst({
      where: { id: newId, is_deleted: false },
      select: { screen_id: true },
    });
    return {
      layoutId: newId,
      duplicatedFrom: layoutId,
      screenId: newRow?.screen_id ?? row.screen_id,
    };
  }

  /** Clone every shared layout referenced by the event default or seat-booking schedules. */
  private async ensureEventLayoutsOwnedOnSave(
    productId: number,
    eventName: string,
    options: {
      defaultLayoutId?: number | null;
      eventConfigs?: EventConfigPayload[];
      existingEventConfigs?: Array<{
        layout_id: number | null;
        is_seat_booking_enabled?: boolean | null;
      }>;
    },
  ): Promise<{
    defaultLayoutId: number | null;
    eventConfigs?: EventConfigPayload[];
    primaryDuplicatedFrom: number | null;
    primaryDuplicatedTo: number | null;
    screenId: number | null;
  }> {
    const defaultLayoutId = options.defaultLayoutId ?? null;
    const layoutIds = new Set<number>();
    if (defaultLayoutId != null && defaultLayoutId > 0) {
      layoutIds.add(defaultLayoutId);
    }

    const collectLayout = (layoutId: number | null | undefined, seatBooking: boolean) => {
      if (!seatBooking || layoutId == null || layoutId <= 0) return;
      layoutIds.add(Number(layoutId));
    };

    for (const ec of options.eventConfigs ?? []) {
      collectLayout(ec.layout_id ?? null, Boolean(ec.is_seat_booking_enabled));
    }
    for (const ec of options.existingEventConfigs ?? []) {
      collectLayout(ec.layout_id ?? null, Boolean(ec.is_seat_booking_enabled));
    }

    const layoutMap = new Map<number, number>();
    let primaryDuplicatedFrom: number | null = null;
    let primaryDuplicatedTo: number | null = null;
    let screenId: number | null = null;

    for (const sourceId of layoutIds) {
      if (layoutMap.has(sourceId)) continue;
      const owned = await this.ensureLayoutOwnedByEventProduct(
        productId,
        sourceId,
        eventName,
        defaultLayoutId,
      );
      layoutMap.set(sourceId, owned.layoutId);
      if (owned.duplicatedFrom != null) {
        layoutMap.set(owned.duplicatedFrom, owned.layoutId);
        if (primaryDuplicatedFrom == null) {
          primaryDuplicatedFrom = owned.duplicatedFrom;
          primaryDuplicatedTo = owned.layoutId;
          screenId = owned.screenId;
        }
      }
    }

    const remapLayoutId = (layoutId: number | null | undefined): number | null => {
      if (layoutId == null || layoutId <= 0) return layoutId ?? null;
      return layoutMap.get(Number(layoutId)) ?? Number(layoutId);
    };

    const remappedDefault =
      defaultLayoutId != null ? remapLayoutId(defaultLayoutId) : null;
    const remappedConfigs = options.eventConfigs?.map(ec => {
      if (!ec.is_seat_booking_enabled || ec.layout_id == null) return ec;
      return { ...ec, layout_id: remapLayoutId(ec.layout_id) };
    });

    return {
      defaultLayoutId: remappedDefault,
      eventConfigs: remappedConfigs,
      primaryDuplicatedFrom,
      primaryDuplicatedTo,
      screenId,
    };
  }

  /** Validates default screen layout belongs to BU (and default screen when set). */
  private async resolveDefaultLayoutIdForEvent(
    businessUnitId: number | null | undefined,
    screenId: number | null | undefined,
    defaultLayoutId: number | null | undefined,
  ): Promise<number | null> {
    if (defaultLayoutId == null) {
      return null;
    }
    if (!businessUnitId) {
      throw new Error('Business unit is required when assigning a default layout');
    }
    const layout = await prisma.screen_layout.findFirst({
      where: {
        id: defaultLayoutId,
        is_deleted: false,
        screen: {
          is_deleted: false,
          business_unit_id: businessUnitId,
          ...(screenId != null ? { id: screenId } : {}),
        },
      },
      select: { id: true },
    });
    if (!layout) {
      throw new Error(
        screenId != null
          ? 'Default layout was not found for the selected default screen'
          : 'Default layout was not found for this business unit',
      );
    }
    return layout.id;
  }

  /** Prisma 7 product.update() expects relation connect/disconnect, not scalar FK fields. */
  private buildProductPrismaUpdateData(
    updateData: Record<string, unknown>,
  ): Prisma.productUpdateInput {
    const scalarFkFields = new Set([
      'business_unit_id',
      'location_id',
      'sub_location_id',
      'category_id',
      'event_series_id',
      'event_season_id',
      'screen_id',
      'default_layout_id',
      'organization_id',
      'voucher_id',
      'base_price_card_id',
    ]);

    const data = {} as Prisma.productUpdateInput;

    for (const [key, value] of Object.entries(updateData)) {
      if (!scalarFkFields.has(key)) {
        (data as Record<string, unknown>)[key] = value;
      }
    }

    const connectOrDisconnect = (id: unknown): { connect: { id: number } } | { disconnect: true } =>
      id == null ? { disconnect: true } : { connect: { id: Number(id) } };

    if (updateData['business_unit_id'] !== undefined) {
      data.business_unit = connectOrDisconnect(updateData['business_unit_id']);
    }
    if (updateData['location_id'] !== undefined) {
      data.location = connectOrDisconnect(updateData['location_id']);
    }
    if (updateData['sub_location_id'] !== undefined) {
      data.sub_location = connectOrDisconnect(updateData['sub_location_id']);
    }
    if (updateData['category_id'] !== undefined) {
      data.category = connectOrDisconnect(updateData['category_id']);
    }
    if (updateData['event_series_id'] !== undefined) {
      data.event_series = connectOrDisconnect(updateData['event_series_id']);
    }
    if (updateData['event_season_id'] !== undefined) {
      data.event_season = connectOrDisconnect(updateData['event_season_id']);
    }
    if (updateData['screen_id'] !== undefined) {
      data.screen = connectOrDisconnect(updateData['screen_id']);
    }
    if (updateData['default_layout_id'] !== undefined) {
      data.default_layout = connectOrDisconnect(updateData['default_layout_id']);
    }
    if (updateData['organization_id'] !== undefined) {
      data.organization = {
        connect: { id: Number(updateData['organization_id']) },
      };
    }
    if (updateData['voucher_id'] !== undefined) {
      data.voucher = connectOrDisconnect(updateData['voucher_id']);
    }

    return data;
  }

  private assertPublishRequirements(input: {
    status: string | null | undefined;
    product_type: string | null | undefined;
    base_price_card_id: number | null | undefined;
    category_id: number | null | undefined;
    event_thumbnail_url?: string | null | undefined;
    product_prices?: Array<{
      sale_channel_id?: number | null;
      price_card_id?: number | null;
      is_active?: boolean | null;
    }> | null;
  }): void {
    // if (input.status !== 'PUBLISHED') {
    //   return;
    // }

    if (!input.base_price_card_id && input.status == 'PUBLISHED' && input.product_type !== 'EVENT') {
      throw new Error('Base price card is required to publish product');
    }

    if (!input.category_id && input.status == 'PUBLISHED') {
      throw new Error('Category is required to publish product');
    }



    const hasSaleChannelWithBasePriceCard = (input.product_prices ?? []).some(price => {
      const hasSaleChannel =
        price.sale_channel_id != null &&
        Number(price.sale_channel_id) > 0 &&
        price.is_active !== false && price.price_card_id != null && Number(price.price_card_id) > 0;
      // const matchesBasePriceCard =
      //   Number(price.price_card_id ?? 0) === Number(input.base_price_card_id);
      return hasSaleChannel ;
    });

    if (!hasSaleChannelWithBasePriceCard && input.status == 'PUBLISHED' && input.product_type !== 'EVENT') {
      throw new Error(
        'At least one sale channel with the base price card is required to publish product',
      );
    }
  }

  private async ensureEventConfigDetPerformanceCodeUnique(
    tx: any,
    organizationId: number,
    detPerformanceCode: string | null | undefined,
    excludeEventConfigId?: number,
  ): Promise<void> {
    const normalized = String(detPerformanceCode ?? '').trim();
    if (!normalized) return;

    const duplicate = await (tx as any).event_config.findFirst({
      where: {
        is_deleted: false,
        det_performance_code: {
          equals: normalized,
          // mode: 'insensitive',
        },
        ...(excludeEventConfigId ? { id: { not: excludeEventConfigId } } : {}),
        product: {
          is: {
            organization_id: organizationId,
            product_type: 'EVENT',
            is_deleted: false,
          },
        },
      },
      select: {
        id: true,
        product_id: true,
        product: { select: { id: true, name: true } },
      },
    });

    if (duplicate) {
      const productLabel =
        (duplicate.product?.name && String(duplicate.product.name).trim()) ||
        `Product #${duplicate.product_id}`;
      throw new Error(
        `DET performance code already exists for event "${productLabel}" (occurrence ID: ${duplicate.id}).`,
      );
    }
  }

  private scheduleDayCodeFromUtcDate(date: Date): string {
    const codes = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
    return codes[date.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6];
  }

  private formatUserDisplayName(u: {
    id?: number;
    first_name?: string | null;
    last_name?: string | null;
    username?: string | null;
  }): string {
    const parts = [u.first_name, u.last_name].filter(Boolean) as string[];
    const joined = parts.join(' ').trim();
    if (joined) return joined;
    const un = (u.username ?? '').trim();
    if (un) return un;
    return u.id != null ? `User #${u.id}` : '';
  }

  private async ensureEventOrganiserUsers(
    organiserIds: number[],
    organizationId: number,
  ): Promise<void> {
    const unique = [...new Set(organiserIds)].filter(id => Number.isInteger(id) && id > 0);
    if (unique.length === 0) {
      return;
    }
    const count = await prisma.users.count({
      where: {
        id: { in: unique },
        organization_id: organizationId,
        is_deleted: false,
        is_active: true,
        role: {
          is: {
            name: { equals: 'organiser' },
            is_deleted: false,
            is_active: true,
            organization_id: organizationId,
          },
        },
      },
    });
    if (count !== unique.length) {
      throw new Error(
        'Every event organiser must be an active user in your organization whose role name is Organiser',
      );
    }
  }

  private async syncEventOrganisers(
    tx: any,
    productId: number,
    items: EventOrganiserPayload[] | undefined | null,
    organizationId: number,
  ) {
    if (items === undefined || items === null) {
      return;
    }

    const seen = new Set<number>();
    const deduped: EventOrganiserPayload[] = [];
    for (const row of items) {
      if (!row?.organiser_id || seen.has(row.organiser_id)) {
        continue;
      }
      seen.add(row.organiser_id);
      deduped.push(row);
    }

    await this.ensureEventOrganiserUsers(
      deduped.map(r => r.organiser_id),
      organizationId,
    );

    const existingRecords = await tx.event_organiser.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true },
    });

    const existingIds = deduped
      .map(i => i.id)
      .filter((id): id is number => id !== undefined && id !== null && id > 0);

    if (existingIds.length > 0) {
      const idsToDelete = existingRecords
        .map((r: { id: number }) => r.id)
        .filter((id: number) => !existingIds.includes(id));
      if (idsToDelete.length > 0) {
        await tx.event_organiser.updateMany({
          where: {
            product_id: productId,
            id: { in: idsToDelete },
            is_deleted: false,
          },
          data: { is_deleted: true },
        });
      }
    } else if (existingRecords.length > 0) {
      await tx.event_organiser.updateMany({
        where: { product_id: productId, is_deleted: false },
        data: { is_deleted: true },
      });
    }

    for (const row of deduped) {
      if (row.id) {
        const existing = await tx.event_organiser.findFirst({
          where: { id: row.id, product_id: productId },
        });
        if (!existing) {
          throw new Error(`Event organiser row ${row.id} was not found for this product`);
        }
        await tx.event_organiser.update({
          where: { id: row.id },
          data: {
            organiser_id: row.organiser_id,
            is_deleted: false,
          },
        });
      } else {
        await tx.event_organiser.create({
          data: {
            product_id: productId,
            organiser_id: row.organiser_id,
            is_deleted: false,
          },
        });
      }
    }
  }

  private async syncEventPresenters(
    tx: any,
    productId: number,
    items: EventPresenterPayload[] | undefined | null,
  ) {
    if (items === undefined || items === null) {
      return;
    }

    const seen = new Set<number>();
    const deduped: EventPresenterPayload[] = [];
    for (const row of items) {
      if (!row?.presenter_id || seen.has(row.presenter_id)) {
        continue;
      }
      seen.add(row.presenter_id);
      deduped.push(row);
    }

    if (deduped.length > 0) {
      const found = await tx.event_presenter.findMany({
        where: {
          id: { in: deduped.map(r => r.presenter_id) },
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });
      if (found.length !== deduped.length) {
        throw new Error('One or more event presenters were not found or are inactive');
      }
    }

    const existingRecords = await tx.product_event_presenter.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true },
    });

    const existingIds = deduped
      .map(i => i.id)
      .filter((id): id is number => id !== undefined && id !== null && id > 0);

    if (existingIds.length > 0) {
      const idsToDelete = existingRecords
        .map((r: { id: number }) => r.id)
        .filter((id: number) => !existingIds.includes(id));
      if (idsToDelete.length > 0) {
        await tx.product_event_presenter.updateMany({
          where: {
            product_id: productId,
            id: { in: idsToDelete },
            is_deleted: false,
          },
          data: { is_deleted: true },
        });
      }
    } else if (existingRecords.length > 0) {
      await tx.product_event_presenter.updateMany({
        where: { product_id: productId, is_deleted: false },
        data: { is_deleted: true },
      });
    }

    for (const row of deduped) {
      if (row.id) {
        const existing = await tx.product_event_presenter.findFirst({
          where: { id: row.id, product_id: productId },
        });
        if (!existing) {
          throw new Error(`Event presenter row ${row.id} was not found for this product`);
        }
        await tx.product_event_presenter.update({
          where: { id: row.id },
          data: {
            presenter_id: row.presenter_id,
            is_deleted: false,
          },
        });
      } else {
        await tx.product_event_presenter.create({
          data: {
            product_id: productId,
            presenter_id: row.presenter_id,
            is_deleted: false,
          },
        });
      }
    }
  }

  private async syncScheduleSaleChannelOverrides(
    tx: any,
    scheduleId: number,
    overrides: ScheduleSaleChannelOverridePayload[] | null | undefined,
  ) {
    if (overrides === undefined) {
      return;
    }

    const list = overrides ?? [];
    const normalized = list
      .filter((o: ScheduleSaleChannelOverridePayload) =>
        Number.isInteger(o.sale_channel_id) && o.sale_channel_id > 0,
      )
      .map((o: ScheduleSaleChannelOverridePayload) => ({
        sale_channel_id: o.sale_channel_id,
        distributor_ids: Array.from(
          new Set(
            (o.distributor_ids ?? []).filter(
              (id: number): id is number => Number.isInteger(id) && id > 0,
            ),
          ),
        ),
      }));

    if (normalized.length === 0) {
      await tx.schedule_sale_channel_override.updateMany({
        where: { schedule_id: scheduleId },
        data: { is_active: false },
      });
      return;
    }

    const keepChannelIds = new Set(normalized.map(n => n.sale_channel_id));

    await tx.schedule_sale_channel_override.updateMany({
      where: {
        schedule_id: scheduleId,
        sale_channel_id: { notIn: [...keepChannelIds] },
      },
      data: { is_active: false },
    });

    for (const row of normalized) {
      await tx.schedule_sale_channel_override.upsert({
        where: {
          schedule_sale_channel_override_unique: {
            schedule_id: scheduleId,
            sale_channel_id: row.sale_channel_id,
          },
        },
        create: {
          schedule_id: scheduleId,
          sale_channel_id: row.sale_channel_id,
          distributor_ids: row.distributor_ids,
          is_active: true,
          is_deleted: false,
        },
        update: {
          distributor_ids: row.distributor_ids,
          is_active: true,
          is_deleted: false,
        },
      });
    }
  }

  private async syncEventConfigs(
    tx: any,
    productId: number,
    payloadEventConfigs: EventConfigPayload[] | undefined | null,
    /**
     * On create the product row is not committed yet, so cloning a super-master
     * (which writes `screen_layout.product_id`) would violate the FK. When true,
     * skip layout ownership here and let the caller run it after commit.
     */
    deferLayoutOwnership = false,
  ) {
    if (payloadEventConfigs === undefined || payloadEventConfigs === null) {
      return;
    }

    const productForLayout = await tx.product.findFirst({
      where: { id: productId },
      select: {
        name: true,
        business_unit_id: true,
        status: true,
        organization_id: true,
        default_layout_id: true,
        screen_id: true,
      },
    });
    const productBusinessUnitId = productForLayout?.business_unit_id ?? null;
    const eventName =
      productForLayout?.name?.trim() || `Event ${productId}`;

    const layoutOwnershipMap = new Map<number, number>();
    if (!deferLayoutOwnership) {
      const layoutIdsToOwn = new Set<number>();
      for (const ec of payloadEventConfigs) {
        if (ec.is_seat_booking_enabled && ec.layout_id != null && ec.layout_id > 0) {
          layoutIdsToOwn.add(Number(ec.layout_id));
        }
      }
      if (productForLayout?.default_layout_id != null && productForLayout.default_layout_id > 0) {
        layoutIdsToOwn.add(productForLayout.default_layout_id);
      }
      for (const sourceId of layoutIdsToOwn) {
        if (layoutOwnershipMap.has(sourceId)) continue;
        const owned = await this.ensureLayoutOwnedByEventProduct(
          productId,
          sourceId,
          eventName,
          productForLayout?.default_layout_id ?? null,
        );
        layoutOwnershipMap.set(sourceId, owned.layoutId);
        if (owned.duplicatedFrom != null) {
          layoutOwnershipMap.set(owned.duplicatedFrom, owned.layoutId);
        }
        if (
          owned.duplicatedFrom != null &&
          productForLayout?.default_layout_id === owned.duplicatedFrom
        ) {
          await tx.product.update({
            where: { id: productId },
            data: {
              default_layout_id: owned.layoutId,
              ...(owned.screenId != null ? { screen_id: owned.screenId } : {}),
            },
          });
          productForLayout.default_layout_id = owned.layoutId;
          if (owned.screenId != null) {
            productForLayout.screen_id = owned.screenId;
          }
        }
      }
    }
    // const isPublished = productForLayout?.status === 'PUBLISHED';
    const organizationId = productForLayout?.organization_id ?? null;

    const existingRecords = await tx.event_config.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true, layout_id: true },
    });
    const existingLayoutByConfigId = new Map<number, number | null>(
      existingRecords.map((row: { id: number; layout_id: number | null }) => [
        row.id,
        row.layout_id ?? null,
      ]),
    );

    const existingIds = payloadEventConfigs
      .map(ec => ec.id)
      .filter((id): id is number => id !== undefined && id !== null && id > 0);

    let eventConfigIdsToRemove: number[] = [];
    if (existingIds.length > 0) {
      eventConfigIdsToRemove = existingRecords
        .map((r: { id: number }) => r.id)
        .filter((id: number) => !existingIds.includes(id));
    } else if (existingRecords.length > 0) {
      eventConfigIdsToRemove = existingRecords.map((r: { id: number }) => r.id);
    }

    if (eventConfigIdsToRemove.length > 0) {
      const removedConfigs = await tx.event_config.findMany({
        where: {
          product_id: productId,
          id: { in: eventConfigIdsToRemove },
          is_deleted: false,
        },
        select: { schedule_id: true },
      });
      const scheduleIdsToRemove = removedConfigs
        .map((c: { schedule_id: number | null }) => c.schedule_id)
        .filter((sid: number | null | undefined): sid is number => sid != null && sid > 0);
      if (scheduleIdsToRemove.length > 0) {
        await tx.schedule.updateMany({
          where: { id: { in: scheduleIdsToRemove } },
          data: { is_active: false, is_deleted: true },
        });
        await tx.schedule_sale_channel_override.updateMany({
          where: { schedule_id: { in: scheduleIdsToRemove } },
          data: { is_active: false, is_deleted: true },
        });
        await tx.det_event.updateMany({
          where: { schedule_id: { in: scheduleIdsToRemove } },
          data: { is_active: false, is_deleted: true },
        });
      }
      await tx.event_config.updateMany({
        where: {
          product_id: productId,
          id: { in: eventConfigIdsToRemove },
          is_deleted: false,
        },
        data: { is_active: false, is_deleted: true },
      });
    }

    for (const ec of payloadEventConfigs) {
      if (organizationId != null) {
        await this.ensureEventConfigDetPerformanceCodeUnique(
          tx,
          organizationId,
          ec.det_performance_code,
          ec.id ?? undefined,
        );
      }
      const startDateTime = ec.start_datetime ? new Date(ec.start_datetime as string | Date) : null;
      const endDateTime = ec.end_datetime ? new Date(ec.end_datetime as string | Date) : null;
      let layout_id = ec.layout_id ?? null;
      const occuranceName = ec.name ?? null;
      let screen_id = ec.screen_id ?? null;

      const isSeatBookingEnabled = ec.is_seat_booking_enabled ?? false;

      if (layout_id != null && layoutOwnershipMap.has(Number(layout_id))) {
        layout_id = layoutOwnershipMap.get(Number(layout_id)) ?? layout_id;
      }

      if (isSeatBookingEnabled && layout_id == null && productForLayout?.default_layout_id != null) {
        layout_id = await this.resolveDefaultLayoutIdForEvent(
          productBusinessUnitId,
          screen_id ?? productForLayout.screen_id,
          productForLayout.default_layout_id,
        );
      }

      if (isSeatBookingEnabled && !layout_id) {
        throw new Error(`${occuranceName}: Screen layout must be selected when seat booking is enabled for an event occurrence`);
      }

      if (!startDateTime || !endDateTime) {
        continue;
      }

      if (endDateTime <= startDateTime) {
        throw new Error('End datetime must be after start datetime');
      }

      if (ec.id) {
        const previousLayoutId = existingLayoutByConfigId.get(ec.id) ?? null;
        const nextLayoutId = layout_id ?? null;
        if (previousLayoutId !== nextLayoutId) {
          await assertScheduleLayoutChangeAllowed(
            tx,
            productId,
            previousLayoutId,
            productForLayout?.default_layout_id,
          );
        }
      }

      if (layout_id != null) {
        const layout = await tx.screen_layout.findFirst({
          where: { id: layout_id, is_deleted: false },
          include: {
            screen: {
              select: { id: true, business_unit_id: true, is_deleted: true },
            },
          },
        });
        if (!layout || layout.screen?.is_deleted) {
          throw new Error(
            `Screen layout ${layout_id} does not exist. Create the layout under Screens or pick a valid layout.`,
          );
        }
        if (
          productBusinessUnitId != null &&
          layout.screen.business_unit_id !== productBusinessUnitId
        ) {
          throw new Error(
            `Screen layout ${layout_id} belongs to a different business unit than this product.`,
          );
        }
        screen_id = layout.screen.id;
      }

      if (!productBusinessUnitId) {
        throw new Error(
          'Business unit is required on the product to create schedules for event occurrences',
        );
      }

      if (screen_id != null) {
        const sameScreenConfigs = await tx.event_config.findMany({
          where: {
            is_deleted: false,
            screen_id,
            product_id: { not: productId },
            ...(ec.id ? { id: { not: ec.id } } : {}),
          },
          select: {
            id: true,
            product_id: true,
            product: { select: { name: true } },
            start_datetime: true,
            end_datetime: true,
          },
        });

        const clashing = sameScreenConfigs.find((conf: any) => {
          if (!conf.start_datetime || !conf.end_datetime) return false;
          const existingStart = new Date(conf.start_datetime).getTime();
          const existingEnd = new Date(conf.end_datetime).getTime();
          return startDateTime.getTime() < existingEnd && endDateTime.getTime() > existingStart;
        });

        if (clashing) {
          const productLabel =
            (clashing.product?.name && String(clashing.product.name).trim()) ||
            `Product #${clashing.product_id}`;
          throw new Error(
            `Schedule conflict on this screen for ${moment(startDateTime).format('YYYY-MM-DD HH:mm')} - ` +
              `${moment(endDateTime).format('YYYY-MM-DD HH:mm')} ` +
              `overlaps with ${productLabel}.`,
          );
        }
      }

      // const canWriteSchedule =
      // ec.price_card_id != null && Number(ec.price_card_id) > 0;
      const scheduleData = {
        name: ec.name ?? null,
        business_unit_id: productBusinessUnitId,
        product_id: productId,
        days_of_week: this.scheduleDayCodeFromUtcDate(startDateTime),
        time_slots: null,
        start_datetime: startDateTime,
        end_datetime: endDateTime,
        // price_card_id: ec.price_card_id,
        det_performance_code: ec.det_performance_code ?? null,
        is_active: ec.is_active ?? true,
        is_deleted: false,
      };
      const scheduleUpdateData = {
        days_of_week: this.scheduleDayCodeFromUtcDate(startDateTime),
        start_datetime: startDateTime,
        end_datetime: endDateTime,
        // price_card_id: ec.price_card_id,
        det_performance_code: ec.det_performance_code ?? null,
        is_active: ec.is_active ?? true,
        is_deleted: false,
      };

      let effectiveScheduleId: number | null = null;

      if (ec.id) {
        const existingEc = await tx.event_config.findFirst({
          where: { id: ec.id, product_id: productId, is_deleted: false },
          select: { schedule_id: true },
        });
        if (!existingEc) {
          throw new Error(`Event occurrence ${ec.id} was not found for this product`);
        }
        let scheduleId = existingEc.schedule_id;
        if (scheduleId) {
          await tx.schedule.update({
            where: { id: scheduleId },
            data: scheduleUpdateData,
          });
        } else if (scheduleData) {
          const createdSchedule = await tx.schedule.create({
            data: scheduleData,
          });
          scheduleId = createdSchedule.id;
        }
        effectiveScheduleId = scheduleId ?? null;
        await tx.event_config.update({
          where: { id: ec.id },
          data: {
            name: ec.name ?? null,
            description: ec.description ?? null,
            start_datetime: startDateTime,
            end_datetime: endDateTime,
            det_performance_code: ec.det_performance_code ?? null,
            det_datetime_verification_status: ec.det_datetime_verification_status ?? false,
            price_card_id: ec.price_card_id ?? null,
            screen_id,
            layout_id,
            is_seat_booking_enabled: ec.is_seat_booking_enabled ?? false,
            registration_start_date: ec.registration_start_date
              ? new Date(ec.registration_start_date as string | Date)
              : null,
            registration_end_date: ec.registration_end_date
              ? new Date(ec.registration_end_date as string | Date)
              : null,
            pos_sales_cutoff_datetime: ec.pos_sales_cutoff_datetime
              ? new Date(ec.pos_sales_cutoff_datetime as string | Date)
              : null,
            schedule_id: effectiveScheduleId,
            is_active: ec.is_active ?? true,
            is_deleted: false,
          },
        });
      } else {
        const createdSchedule = await tx.schedule.create({
          data: scheduleData,
        });
        effectiveScheduleId = createdSchedule.id;
        await tx.event_config.create({
          data: {
            product_id: productId,
            name: ec.name ?? null,
            description: ec.description ?? null,
            start_datetime: startDateTime,
            end_datetime: endDateTime,
            det_performance_code: ec.det_performance_code ?? null,
            det_datetime_verification_status: ec.det_datetime_verification_status ?? false,
            price_card_id: ec.price_card_id ?? null,
            screen_id,
            layout_id,
            is_seat_booking_enabled: ec.is_seat_booking_enabled ?? false,
            registration_start_date: ec.registration_start_date
              ? new Date(ec.registration_start_date as string | Date)
              : null,
            registration_end_date: ec.registration_end_date
              ? new Date(ec.registration_end_date as string | Date)
              : null,
            pos_sales_cutoff_datetime: ec.pos_sales_cutoff_datetime
              ? new Date(ec.pos_sales_cutoff_datetime as string | Date)
              : null,
            schedule_id: effectiveScheduleId,
            is_active: ec.is_active ?? true,
            is_deleted: false,
          },
        });
      }

      if (
        effectiveScheduleId != null &&
        ec.schedule_sale_channel_overrides !== undefined
      ) {
        await this.syncScheduleSaleChannelOverrides(
          tx,
          effectiveScheduleId,
          ec.schedule_sale_channel_overrides,
        );
      }
    }
  }

  private getEventAddonSortDelegate(tx: any) {
    const delegate = tx?.event_addon_sort;
    if (!delegate) {
      throw new Error(
        'Prisma client is missing event_addon_sort. Restart the backend after running `npx prisma generate`.',
      );
    }
    return delegate;
  }

  private async syncEventAddonSort(
    tx: any,
    productId: number,
    selectedAddonIds: number[],
    sortsPayload?: EventAddonSortEntry[] | null,
  ) {
    const eventAddonSort = this.getEventAddonSortDelegate(tx);
    const addonIds = Array.from(
      new Set(
        selectedAddonIds.filter(
          (addonId): addonId is number =>
            Number.isInteger(addonId) && addonId > 0,
        ),
      ),
    );

    if (addonIds.length === 0) {
      await eventAddonSort.deleteMany({
        where: { product_id: productId },
      });
      return;
    }

    await eventAddonSort.deleteMany({
      where: {
        product_id: productId,
        addon_id: { notIn: addonIds },
      },
    });

    const sortByAddon = new Map<number, number>();
    for (const entry of sortsPayload ?? []) {
      if (addonIds.includes(entry.addon_id)) {
        sortByAddon.set(entry.addon_id, Math.max(0, Number(entry.sort_order) || 0));
      }
    }
    addonIds.forEach((addonId, index) => {
      if (!sortByAddon.has(addonId)) {
        sortByAddon.set(addonId, index + 1);
      }
    });

    for (const [addon_id, sort_order] of sortByAddon) {
      await eventAddonSort.upsert({
        where: {
          product_id_addon_id: {
            product_id: productId,
            addon_id,
          },
        },
        create: {
          product_id: productId,
          addon_id,
          sort_order,
        },
        update: { sort_order },
      });
    }
  }

  private async syncAddonScheduleStocks(
    tx: any,
    productId: number,
    selectedAddonIds: number[],
    stocksPayload?: ProductAddonScheduleStockEntry[] | null,
  ) {
    const addonIds = Array.from(
      new Set(
        selectedAddonIds.filter(
          (addonId): addonId is number =>
            Number.isInteger(addonId) && addonId > 0,
        ),
      ),
    );

    await tx.addon_schedule_stock.updateMany({
      where: {
        product_id: productId,
        ...(addonIds.length > 0
          ? { addon_id: { notIn: addonIds } }
          : {}),
      },
      data: { is_active: false },
    });

    if (!stocksPayload || stocksPayload.length === 0) {
      if (addonIds.length === 0) {
        await tx.addon_schedule_stock.updateMany({
          where: { product_id: productId },
          data: { is_active: false },
        });
      }
      return;
    }

    const rows: Array<{
      product_id: number;
      addon_id: number;
      schedule_id: number;
      stock: number;
      is_active: boolean;
    }> = [];

    for (const entry of stocksPayload) {
      if (!addonIds.includes(entry.addon_id)) {
        continue;
      }

      for (const stockRow of entry.schedule_stocks || []) {
        if (!stockRow.schedule_id || stockRow.schedule_id <= 0) {
          continue;
        }

        const isActive = stockRow.is_active !== false;
        rows.push({
          product_id: productId,
          addon_id: entry.addon_id,
          schedule_id: stockRow.schedule_id,
          stock: isActive ? Math.max(0, Number(stockRow.stock) || 0) : 0,
          is_active: isActive,
        });
      }
    }

    const desiredKeys = new Set(
      rows.map(r => `${r.addon_id}:${r.schedule_id}`),
    );

    const existingForSelectedAddons = await tx.addon_schedule_stock.findMany({
      where: {
        product_id: productId,
        addon_id: { in: addonIds },
      },
      select: { id: true, addon_id: true, schedule_id: true },
    });

    const staleIds = existingForSelectedAddons
      .filter((row: { addon_id: number, schedule_id: number }) => !desiredKeys.has(`${row.addon_id}:${row.schedule_id}`))
      .map((row: { id: number }) => row.id);

    if (staleIds.length > 0) {
      await tx.addon_schedule_stock.updateMany({
        where: { id: { in: staleIds } },
        data: { is_active: false },
      });
    }

    for (const row of rows) {
      await tx.addon_schedule_stock.upsert({
        where: {
          addon_schedule_stock_unique: {
            product_id: row.product_id,
            addon_id: row.addon_id,
            schedule_id: row.schedule_id,
          },
        },
        create: {
          product_id: row.product_id,
          addon_id: row.addon_id,
          schedule_id: row.schedule_id,
          stock: row.stock,
          is_active: row.is_active,
          is_deleted: false,
        },
        update: {
          stock: row.stock,
          is_active: row.is_active,
          is_deleted: false,
        },
      });
    }
  }

  private async syncEventCastAndCrew(
    tx: any,
    productId: number,
    items: EventCastAndCrewPayload[] | undefined | null,
  ) {
    if (items === undefined || items === null) {
      return;
    }

    const existingRecords = await tx.event_cast_and_crew.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true },
    });

    const payloadIds = items
      .map(i => i.id)
      .filter((id): id is number => id !== undefined && id !== null && id > 0);

    const replaceAllRows = payloadIds.length === 0 && items.length > 0;
    const idsToDelete = replaceAllRows
      ? existingRecords.map((r: { id: number }) => r.id)
      : existingRecords
          .map((r: { id: number }) => r.id)
          .filter((id: number) => !payloadIds.includes(id));

    if (idsToDelete.length > 0) {
      await tx.event_cast_and_crew.updateMany({
        where: {
          product_id: productId,
          id: { in: idsToDelete },
          is_deleted: false,
        },
        data: { is_deleted: true },
      });
    }

    for (let index = 0; index < items.length; index++) {
      const row = items[index];
      if (!row || !row.cast_and_crew_id) {
        continue;
      }
      const member = await tx.cast_and_crew.findFirst({
        where: { id: row.cast_and_crew_id, is_deleted: false },
      });
      if (!member) {
        throw new Error(`Cast and crew ${row.cast_and_crew_id} was not found`);
      }
      const sort_order = row.sort_order ?? index;
      if (row.id && row.id > 0) {
        const existing = await tx.event_cast_and_crew.findFirst({
          where: { id: row.id, product_id: productId },
        });
        if (!existing) {
          throw new Error(`Event cast row ${row.id} was not found for this product`);
        }
        await tx.event_cast_and_crew.update({
          where: { id: row.id },
          data: {
            cast_and_crew_id: row.cast_and_crew_id,
            stage_name: row.stage_name ?? null,
            sort_order,
            is_active: row.is_active ?? true,
            is_deleted: false,
          },
        });
      } else {
        await tx.event_cast_and_crew.create({
          data: {
            product_id: productId,
            cast_and_crew_id: row.cast_and_crew_id,
            stage_name: row.stage_name ?? null,
            sort_order,
            is_active: row.is_active ?? true,
            is_deleted: false,
          },
        });
      }
    }
  }

  private async syncEventTimelines(
    tx: any,
    productId: number,
    items: EventTimelinePayload[] | undefined | null,
  ) {
    if (items === undefined || items === null) {
      return;
    }

    const existingRecords = await tx.event_timeline.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true },
    });

    const payloadIds = items
      .map(i => i.id)
      .filter((id): id is number => id !== undefined && id !== null && id > 0);

    const replaceAllRows = payloadIds.length === 0 && items.length > 0;
    const idsToDelete = replaceAllRows
      ? existingRecords.map((r: { id: number }) => r.id)
      : existingRecords
          .map((r: { id: number }) => r.id)
          .filter((id: number) => !payloadIds.includes(id));

    if (idsToDelete.length > 0) {
      await tx.event_timeline.updateMany({
        where: {
          product_id: productId,
          id: { in: idsToDelete },
          is_deleted: false,
        },
        data: { is_deleted: true },
      });
    }

    for (let index = 0; index < items.length; index++) {
      const row = items[index];
      if (!row) {
        continue;
      }
      const title = (row.title || '').trim();
      if (!title) {
        continue;
      }
      const sort_order = row.sort_order ?? index;
      const duration = row.duration ?? 0;
      if (row.id && row.id > 0) {
        const existing = await tx.event_timeline.findFirst({
          where: { id: row.id, product_id: productId },
        });
        if (!existing) {
          throw new Error(`Event timeline row ${row.id} was not found for this product`);
        }
        await tx.event_timeline.update({
          where: { id: row.id },
          data: {
            title,
            description: row.description ?? null,
            duration,
            sort_order,
            is_active: row.is_active ?? true,
            is_deleted: false,
          },
        });
      } else {
        await tx.event_timeline.create({
          data: {
            product_id: productId,
            title,
            description: row.description ?? null,
            duration,
            sort_order,
            is_active: row.is_active ?? true,
            is_deleted: false,
          },
        });
      }
    }
  }

  private async syncEventGalleries(
    tx: any,
    productId: number,
    items: EventGalleryPayload[] | undefined | null,
  ) {
    if (items === undefined || items === null) {
      return;
    }

    const existingRecords = await tx.event_gallery.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true },
    });

    const payloadIds = items
      .map(i => i.id)
      .filter((id): id is number => id !== undefined && id !== null && id > 0);

    const replaceAllRows = payloadIds.length === 0 && items.length > 0;
    const idsToDelete = replaceAllRows
      ? existingRecords.map((r: { id: number }) => r.id)
      : existingRecords
          .map((r: { id: number }) => r.id)
          .filter((id: number) => !payloadIds.includes(id));

    if (idsToDelete.length > 0) {
      await tx.event_gallery.updateMany({
        where: {
          product_id: productId,
          id: { in: idsToDelete },
          is_deleted: false,
        },
        data: { is_deleted: true },
      });
    }

    for (let index = 0; index < items.length; index++) {
      const row = items[index];
      if (!row) {
        continue;
      }
      const image_url = (row.image_url || '').trim();
      if (!image_url) {
        continue;
      }
      const sort_order = row.sort_order ?? index;
      if (row.id && row.id > 0) {
        const existing = await tx.event_gallery.findFirst({
          where: { id: row.id, product_id: productId },
        });
        if (!existing) {
          throw new Error(`Event gallery row ${row.id} was not found for this product`);
        }
        await tx.event_gallery.update({
          where: { id: row.id },
          data: {
            image_url,
            sort_order,
            is_active: row.is_active ?? true,
            is_deleted: false,
          },
        });
      } else {
        await tx.event_gallery.create({
          data: {
            product_id: productId,
            image_url,
            sort_order,
            is_active: row.is_active ?? true,
            is_deleted: false,
          },
        });
      }
    }
  }

  private async assertEligibleProductTranslationLanguages(tx: any, languageIds: number[]) {
    if (languageIds.length === 0) {
      return;
    }
    const langs = await tx.languages.findMany({
      where: {
        id: { in: languageIds },
        is_deleted: false,
        is_active: true,
        is_translated: true,
        NOT: {
          code: { equals: 'en' },
        },
      },
      select: { id: true },
    });
    if (langs.length !== languageIds.length) {
      throw new Error(
        'Each product translation must use an active, non-English language that is marked for translation',
      );
    }
  }

  private async syncProductTranslations(
    tx: any,
    productId: number,
    items: ProductTranslationPayload[] | undefined | null,
    fallbackName: string,
  ) {
    if (items === undefined || items === null) {
      return;
    }

    const dedupedMap = new Map<number, ProductTranslationPayload>();
    for (const row of items) {
      if (!row || typeof row.language_id !== 'number' || row.language_id <= 0) {
        continue;
      }
      dedupedMap.set(row.language_id, row);
    }
    const deduped = Array.from(dedupedMap.values());

    if (deduped.length === 0) {
      await tx.product_translation.deleteMany({
        where: { product_id: productId },
      });
      return;
    }

    const langIds = deduped.map(r => r.language_id);
    await this.assertEligibleProductTranslationLanguages(tx, langIds);

    const safeFallback = (fallbackName || 'Product').trim() || 'Product';

    for (const row of deduped) {
      const nameRaw = row.name != null ? String(row.name).trim() : '';
      const name = nameRaw || safeFallback;
      const kw = Array.isArray(row.event_seo_keywords)
        ? row.event_seo_keywords.map(k => String(k || '').trim()).filter(Boolean)
        : [];

      await tx.product_translation.upsert({
        where: {
          product_id_language_id: {
            product_id: productId,
            language_id: row.language_id,
          },
        },
        create: {
          product_id: productId,
          language_id: row.language_id,
          name,
          description: row.description ?? null,
          short_description: row.short_description ?? null,
          event_terms_and_conditions: row.event_terms_and_conditions ?? null,
          event_dress_code_description: row.event_dress_code_description ?? null,
          event_timeline_heading: row.event_timeline_heading ?? null,
          event_timeline_subheading: row.event_timeline_subheading ?? null,
          event_timeline_programme: row.event_timeline_programme ?? null,
          event_cast_and_crew_description: row.event_cast_and_crew_description ?? null,
          event_thumbnail_url: row.event_thumbnail_url ?? null,
          event_media_url: row.event_media_url ?? null,
          event_seo_title: row.event_seo_title ?? null,
          event_seo_description: row.event_seo_description ?? null,
          event_seo_keywords: kw,
          event_seo_image_url: row.event_seo_image_url ?? null,
          event_seo_image_alt_text: row.event_seo_image_alt_text ?? null,
        },
        update: {
          name,
          description: row.description ?? null,
          short_description: row.short_description ?? null,
          event_terms_and_conditions: row.event_terms_and_conditions ?? null,
          event_dress_code_description: row.event_dress_code_description ?? null,
          event_timeline_heading: row.event_timeline_heading ?? null,
          event_timeline_subheading: row.event_timeline_subheading ?? null,
          event_timeline_programme: row.event_timeline_programme ?? null,
          event_cast_and_crew_description: row.event_cast_and_crew_description ?? null,
          event_thumbnail_url: row.event_thumbnail_url ?? null,
          event_media_url: row.event_media_url ?? null,
          event_seo_title: row.event_seo_title ?? null,
          event_seo_description: row.event_seo_description ?? null,
          event_seo_keywords: kw,
          event_seo_image_url: row.event_seo_image_url ?? null,
          event_seo_image_alt_text: row.event_seo_image_alt_text ?? null,
        },
      });
    }

    await tx.product_translation.deleteMany({
      where: {
        product_id: productId,
        language_id: { notIn: langIds },
      },
    });
  }

  private async syncSchedulesFromCourseSessions(
    productId: number,
    businessUnitId: number | null,
    tx: any,
  ): Promise<void> {
    if (!businessUnitId) {
      console.log('syncSchedulesFromCourseSessions: No businessUnitId provided');
      return;
    }

    console.log(
      'syncSchedulesFromCourseSessions: Starting for product',
      productId,
      'businessUnit',
      businessUnitId,
    );

    const product = await tx.product.findFirst({
      where: { id: productId, is_deleted: false },
      select: { start_date: true, end_date: true },
    });

    if (!product) {
      console.log('syncSchedulesFromCourseSessions: Product not found');
      return;
    }

    const courseSessions = await tx.course_session.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        time_slot_id: true,
        session_dates: true,
        days_of_week: true,
      },
    });

    console.log('syncSchedulesFromCourseSessions: Found', courseSessions.length, 'course sessions');

    if (courseSessions.length === 0) {
      const existingSchedules = await tx.schedule.findMany({
        where: { product_id: productId },
      });
      for (const schedule of existingSchedules) {
        await tx.schedule.update({
          where: { id: schedule.id },
          data: { is_active: false },
        });
      }
      return;
    }

    const productPrices = await tx.product_price.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
      },
      select: {
        sale_channel_id: true,
        price_card_id: true,
      },
    });

    const productTimeSlots = await tx.product_time_slot.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
      },
      select: {
        id: true,
        time_slot_range_id: true,
      },
    });

    const timeSlotRangeToProductTimeSlot = new Map<number, number>();
    for (const pts of productTimeSlots) {
      timeSlotRangeToProductTimeSlot.set(pts.time_slot_range_id, pts.id);
    }

    const scheduleKey = (date: Date, productTimeSlotId: number, saleChannelId: number | null) => {
      const dateStr = date.toISOString().split('T')[0];
      return `${dateStr}-${productTimeSlotId}-${saleChannelId ?? 'n'}`;
    };

    const newScheduleKeys = new Set<string>();
    const newScheduleDetails = new Map<
      string,
      {
        date: Date;
        productTimeSlotId: number;
        saleChannelId: number | null;
        priceCardId: number | null;
        dayOfWeek: string;
      }
    >();

    console.log(
      'syncSchedulesFromCourseSessions: productTimeSlots count:',
      productTimeSlots.length,
    );
    console.log(
      'syncSchedulesFromCourseSessions: timeSlotRangeToProductTimeSlot map:',
      Array.from(timeSlotRangeToProductTimeSlot.entries()),
    );
    console.log('syncSchedulesFromCourseSessions: productPrices count:', productPrices.length);

    for (const session of courseSessions) {
      console.log('syncSchedulesFromCourseSessions: Processing session', session.id, {
        time_slot_id: session.time_slot_id,
        session_dates_count: session.session_dates?.length || 0,
        session_dates: session.session_dates,
      });

      if (!session.time_slot_id) {
        console.log(
          'syncSchedulesFromCourseSessions: Session',
          session.id,
          'has no time_slot_id - SKIPPING',
        );
        continue;
      }

      const productTimeSlotId = timeSlotRangeToProductTimeSlot.get(session.time_slot_id);
      if (!productTimeSlotId) {
        console.log(
          'syncSchedulesFromCourseSessions: No product_time_slot found for time_slot_range_id',
          session.time_slot_id,
          'Available mappings:',
          Array.from(timeSlotRangeToProductTimeSlot.keys()),
          '- SKIPPING',
        );
        continue;
      }

      let sessionDates: Date[] = [];

      if (session.session_dates && session.session_dates.length > 0) {
        sessionDates = session.session_dates
          .map((d: any) => new Date(d))
          .filter((d: Date) => !isNaN(d.getTime()));
        console.log(
          'syncSchedulesFromCourseSessions: Using',
          sessionDates.length,
          'included dates from session.session_dates',
        );
      } else {
        console.log(
          'syncSchedulesFromCourseSessions: No session_dates found, skipping schedule creation for this session',
        );
      }

      if (sessionDates.length === 0) {
        console.log(
          'syncSchedulesFromCourseSessions: Session',
          session.id,
          'has no session_dates and no valid days_of_week - SKIPPING',
        );
        continue;
      }

      console.log(
        'syncSchedulesFromCourseSessions: Session',
        session.id,
        'VALID - processing',
        sessionDates.length,
        'dates with productTimeSlotId:',
        productTimeSlotId,
      );

      const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

      for (const sessionDate of sessionDates) {
        const date = new Date(sessionDate);
        if (isNaN(date.getTime())) {
          console.log('syncSchedulesFromCourseSessions: Invalid date:', sessionDate, '- SKIPPING');
          continue;
        }

        const dayOfWeek = dayNames[date.getDay()] || 'MON';
        console.log(
          'syncSchedulesFromCourseSessions: Processing date',
          date.toISOString().split('T')[0],
          'dayOfWeek:',
          dayOfWeek,
        );

        if (productPrices.length === 0) {
          const key = scheduleKey(date, productTimeSlotId, null);
          newScheduleKeys.add(key);
          newScheduleDetails.set(key, {
            date,
            productTimeSlotId,
            saleChannelId: null,
            priceCardId: null,
            dayOfWeek,
          });
        } else {
          for (const price of productPrices) {
            const key = scheduleKey(date, productTimeSlotId, price.sale_channel_id);
            newScheduleKeys.add(key);
            newScheduleDetails.set(key, {
              date,
              productTimeSlotId,
              saleChannelId: price.sale_channel_id,
              priceCardId: price.price_card_id,
              dayOfWeek,
            });
          }
        }
      }
    }

    console.log(
      'syncSchedulesFromCourseSessions: Total schedules to create/update:',
      newScheduleKeys.size,
    );

    const existingSchedules = await tx.schedule.findMany({
      where: { product_id: productId },
      select: {
        id: true,
        date: true,
        time_slots: true,
        scheduleSaleChannels: {
          select: {
            sale_channel_id: true,
          },
        },
      },
    });

    console.log(
      'syncSchedulesFromCourseSessions: Found',
      existingSchedules.length,
      'existing schedules',
    );

    const existingKeyToId = new Map<string, number>();
    let deactivatedCount = 0;
    for (const schedule of existingSchedules) {
      const channelIds = schedule.scheduleSaleChannels.map((s: { sale_channel_id: number }) =>
        Number(s.sale_channel_id),
      );
      const keysForSchedule =
        channelIds.length > 0
          ? channelIds.map((cid: number) => scheduleKey(schedule.date, schedule.time_slots, cid))
          : [scheduleKey(schedule.date, schedule.time_slots, null)];

      for (const key of keysForSchedule) {
        existingKeyToId.set(key, schedule.id);
      }

      const hasAnyActiveKey = keysForSchedule.some((key: string) => newScheduleKeys.has(key));
      if (!hasAnyActiveKey) {
        await tx.schedule.update({
          where: { id: schedule.id },
          data: { is_active: false },
        });
        deactivatedCount++;
      }
    }

    console.log('syncSchedulesFromCourseSessions: Deactivated', deactivatedCount, 'schedules');

    let updatedCount = 0;
    let createdCount = 0;
    for (const key of newScheduleKeys) {
      const existingId = existingKeyToId.get(key);
      if (existingId) {
        await tx.schedule.update({
          where: { id: existingId },
          data: { is_active: true },
        });
        updatedCount++;
        continue;
      }

      const details = newScheduleDetails.get(key);
      if (!details) continue;

      await tx.schedule.create({
        data: {
          business_unit_id: businessUnitId,
          product_id: productId,
          date: details.date,
          days_of_week: details.dayOfWeek,
          time_slots: details.productTimeSlotId,
          price_card_id: details.priceCardId,
          is_active: true,
          scheduleSaleChannels:
            details.saleChannelId != null
              ? {
                  create: [
                    {
                      sale_channel_id: details.saleChannelId,
                    },
                  ],
                }
              : undefined,
        },
      });
      createdCount++;
    }

    console.log(
      'syncSchedulesFromCourseSessions: Created',
      createdCount,
      'schedules, updated',
      updatedCount,
      'schedules',
    );
  }

  private async createCourseSessionsFromSessions(
    productId: number,
    courseSessions: any[],
    tx: any,
  ) {
    try {
      console.log('createCourseSessionsFromSessions called with:', {
        productId,
        courseSessionsCount: courseSessions?.length || 0,
        courseSessions: JSON.stringify(courseSessions, null, 2),
      });

      if (!courseSessions || courseSessions.length === 0) {
        console.log('No course sessions provided, returning early');
        return;
      }

      const product = await tx.product.findFirst({
        where: { id: productId, is_deleted: false },
        select: { start_date: true, end_date: true, business_unit_id: true },
      });

      if (!product) {
        throw new Error('Product was not found');
      }

      if (!product.business_unit_id) {
        console.log(
          `Product ${productId} has no business_unit_id, skipping course_schedule creation`,
        );
      }

      const existingSessionIds = courseSessions
        .map(s => s.id)
        .filter(id => id !== undefined && id !== null && id > 0);

      console.log('Existing session IDs from payload:', existingSessionIds);

      const existingRecords = await tx.course_session.findMany({
        where: {
          product_id: productId,
          is_deleted: false,
        },
        select: { id: true },
      });

      console.log(
        'Existing non-deleted records:',
        existingRecords.map((r: any) => r.id),
      );

      if (existingSessionIds.length > 0) {
        const idsToDelete = existingRecords
          .map((r: any) => r.id)
          .filter((id: number) => !existingSessionIds.includes(id));

        if (idsToDelete.length > 0) {
          console.log('Marking sessions as deleted:', idsToDelete);
          await tx.course_session.updateMany({
            where: {
              product_id: productId,
              id: { in: idsToDelete },
              is_deleted: false,
            },
            data: { is_deleted: true },
          });
        }
      } else if (existingRecords.length > 0) {
        console.log('No existing IDs in payload, marking all existing as deleted');
        await tx.course_session.updateMany({
          where: {
            product_id: productId,
            is_deleted: false,
          },
          data: { is_deleted: true },
        });
      }

      const sessionData: any[] = [];
      const sessionsToUpdate: any[] = [];

      for (const session of courseSessions) {
        console.log('Processing session:', JSON.stringify(session, null, 2));

        if (session.time_slots === undefined || session.time_slots === null) {
          console.log('Skipping session - no time_slots:', session);
          continue;
        }

        const sessionDates: Date[] = [];
        const daysOfWeek: string[] = [];
        const excludedDates: Date[] = [];
        const excludedDateKeys = new Set<string>();

        if (session.excluded_dates && session.excluded_dates.length > 0) {
          for (const dateStr of session.excluded_dates) {
            if (!dateStr) continue;
            try {
              const date = new Date(dateStr);
              if (!isNaN(date.getTime())) {
                excludedDates.push(date);
                const dateKey = date.toISOString().split('T')[0];
                if (dateKey) {
                  excludedDateKeys.add(dateKey);
                }
              }
            } catch (error) {
              console.error('Error processing excluded date:', dateStr, error);
            }
          }
          console.log(
            'Processing excluded_dates for dashboard display:',
            excludedDates.length,
            'dates',
          );
        }

        if (session.dates && session.dates.length > 0) {
          for (const dateStr of session.dates) {
            if (!dateStr) continue;
            try {
              const date = new Date(dateStr);
              if (!isNaN(date.getTime())) {
                const dateKey = date.toISOString().split('T')[0];
                if (dateKey && !excludedDateKeys.has(dateKey)) {
                  sessionDates.push(date);
                } else if (dateKey) {
                  console.log('Filtering out excluded date from session_dates:', dateKey);
                }
              }
            } catch (error) {
              console.error('Error processing included date:', dateStr, error);
            }
          }
          console.log(
            'Processing included dates from session.dates:',
            sessionDates.length,
            'dates (after filtering excluded dates)',
          );
        }

        if (session.days_of_week && session.days_of_week.length > 0) {
          daysOfWeek.push(...session.days_of_week);
          console.log('Preserving days_of_week:', session.days_of_week);
        }

        const sessionRecord = {
          product_id: productId,
          time_slot_id: session.time_slots ?? null,
          attribute_id: session.attributes ?? null,
          instructor_id: session.instructors ?? null,
          session_dates: sessionDates,
          days_of_week: daysOfWeek,
          excluded_dates: excludedDates,
          is_active: session.is_active !== undefined ? session.is_active : true,
          is_deleted: false,
        };

        console.log('Session record:', JSON.stringify(sessionRecord, null, 2));
        console.log(
          `Session instructor_id: ${sessionRecord.instructor_id}, time_slot_id: ${sessionRecord.time_slot_id}, is_active: ${sessionRecord.is_active}`,
        );

        if (!sessionRecord.instructor_id) {
          console.warn(
            `WARNING: Session has no instructor_id! This will prevent course_schedule creation for this session.`,
          );
        }

        if (session.id && session.id > 0) {
          sessionsToUpdate.push({ id: session.id, data: sessionRecord });
        } else {
          sessionData.push(sessionRecord);
        }
      }

      for (const { id, data } of sessionsToUpdate) {
        try {
          await tx.course_session.update({
            where: { id: Number(id) },
            data: data,
          });
          console.log('Updated course session:', id);
        } catch (updateError: any) {
          console.error('Error updating course session:', updateError);
          sessionData.push(data);
        }
      }

      console.log(`Total sessions to create: ${sessionData.length}`);

      if (sessionData.length > 0) {
        const result = await tx.course_session.createMany({
          data: sessionData,
        });
        console.log('Course sessions created successfully:', result);
      }

      const allSessionData = [...sessionsToUpdate.map(s => s.data), ...sessionData];

      if (product.business_unit_id && allSessionData.length > 0) {
        await this.createCourseSchedulesFromSessions(
          productId,
          product.business_unit_id,
          allSessionData,
          tx,
        );
      }
    } catch (error: any) {
      console.error('Error creating course sessions:', error);
      console.error('Error stack:', error.stack);
      throw new Error(`Failed to create course sessions. ${error.message || error}`);
    }
  }

  private async createCourseSchedulesFromSessions(
    productId: number,
    businessUnitId: number,
    sessionData: any[],
    tx: any,
  ): Promise<void> {
    try {
      console.log(
        'createCourseSchedulesFromSessions called for product:',
        productId,
        'businessUnit:',
        businessUnitId,
      );

      const product = await tx.product.findFirst({
        where: { id: productId, is_deleted: false },
        select: { start_date: true, end_date: true },
      });

      if (!product) {
        console.log('createCourseSchedulesFromSessions: Product not found');
        return;
      }

      const timeSlotIds = [
        ...new Set(sessionData.map((s: any) => s.time_slot_id).filter(Boolean)),
      ] as number[];
      const timeSlots =
        timeSlotIds.length > 0
          ? await tx.time_slot_range.findMany({
              where: { id: { in: timeSlotIds }, is_deleted: false },
              select: { id: true, start_time: true, end_time: true },
            })
          : [];
      type TimeSlotRange = { id: number; start_time: Date; end_time: Date };
      const timeSlotMap = new Map<number, TimeSlotRange>(
        timeSlots.map((ts: TimeSlotRange) => [ts.id, ts]),
      );

      const scheduleData: any[] = [];

      let sessionIndex = 0;
      for (const session of sessionData) {
        const groupIdentifierKey = `course-${productId}-${sessionIndex}`;
        sessionIndex += 1;
        const instructorId = session.instructor_id;
        const timeSlotId = session.time_slot_id;

        if (!timeSlotId) {
          console.log('Skipping schedule creation - missing time_slot_id:', session);
          continue;
        }

        if (!instructorId) {
          console.log(
            'WARNING: Skipping schedule creation - missing instructor_id for session:',
            session,
          );
          console.log(
            'This session will not have schedules created. Please ensure instructor_id is provided in course sessions.',
          );
          continue;
        }

        const timeSlot = timeSlotMap.get(timeSlotId);
        if (!timeSlot) {
          console.log('Skipping schedule creation - time_slot not found:', timeSlotId);
          continue;
        }

        let datesToProcess: Date[] = [];

        if (session.session_dates && session.session_dates.length > 0) {
          for (const date of session.session_dates) {
            const dateObj = typeof date === 'string' ? new Date(date) : date;
            if (!isNaN(dateObj.getTime())) {
              datesToProcess.push(dateObj);
            }
          }
          console.log(
            'createCourseSchedulesFromSessions: Using',
            datesToProcess.length,
            'included dates from session.session_dates',
          );
        } else {
          console.log(
            'createCourseSchedulesFromSessions: No session_dates found, skipping schedule creation for this session',
          );
        }

        if (datesToProcess.length === 0) {
          console.log('No dates to process for session:', session);
          continue;
        }

        const tsStart =
          timeSlot.start_time instanceof Date ? timeSlot.start_time : new Date(timeSlot.start_time);
        const tsEnd =
          timeSlot.end_time instanceof Date ? timeSlot.end_time : new Date(timeSlot.end_time);

        for (const sessionDate of datesToProcess) {
          const dayStart = new Date(sessionDate);
          dayStart.setHours(0, 0, 0, 0);

          const scheduleStart = new Date(dayStart);
          scheduleStart.setHours(
            tsStart.getHours(),
            tsStart.getMinutes(),
            tsStart.getSeconds(),
            tsStart.getMilliseconds(),
          );
          const scheduleEnd = new Date(dayStart);
          scheduleEnd.setHours(
            tsEnd.getHours(),
            tsEnd.getMinutes(),
            tsEnd.getSeconds(),
            tsEnd.getMilliseconds(),
          );

          console.log(
            `Creating schedule for date ${dayStart.toISOString()}, instructor ${instructorId}, time_slot ${timeSlotId}, attribute ${session.attribute_id || 'null'}`,
          );
          scheduleData.push({
            business_unit_id: businessUnitId,
            instructor_id: instructorId,
            time_slot_id: timeSlotId,
            date: dayStart,
            start_time: scheduleStart,
            end_time: scheduleEnd,
            schedule_type: 'COURSE',
            course_id: productId,
            schedule_Status: 'SCHEDULED',
            attribute_id: session.attribute_id || null,
            group_identifier_key: groupIdentifierKey,
            is_active: true,
            is_deleted: false,
          });
        }
      }

      if (scheduleData.length > 0) {
        console.log(`Creating ${scheduleData.length} course schedules`);
        await tx.course_schedule.createMany({
          data: scheduleData,
          skipDuplicates: true,
        });
        console.log('Course schedules created successfully');
      } else {
        console.log('No course schedules to create');
      }
    } catch (error: any) {
      console.error('Error creating course schedules:', error);
      console.error('Error stack:', error.stack);
      throw new Error(`Failed to create course schedules. ${error.message || error}`);
    }
  }

  private async upsertCoursePricing(productId: number, coursePricing: any[], tx: any) {
    try {
      console.log('upsertCoursePricing called with:', {
        productId,
        coursePricingCount: coursePricing?.length || 0,
        coursePricing: JSON.stringify(coursePricing, null, 2),
      });

      if (!coursePricing || coursePricing.length === 0) {
        console.log('No course pricing provided, marking all as deleted');
        // Only mark as deleted if there are existing records (for updates)
        const existingCount = await tx.course_pricing.count({
          where: { product_id: productId, is_deleted: false },
        });
        if (existingCount > 0) {
          await tx.course_pricing.updateMany({
            where: { product_id: productId, is_deleted: false },
            data: { is_deleted: true },
          });
        }
        return;
      }

      // Get existing pricing IDs from the payload
      const existingIds = coursePricing
        .map(p => p.id)
        .filter(id => id !== undefined && id !== null && id > 0);

      console.log('Existing pricing IDs from payload:', existingIds);

      // Check if there are any existing non-deleted records
      const existingRecords = await tx.course_pricing.findMany({
        where: {
          product_id: productId,
          is_deleted: false,
        },
        select: { id: true },
      });

      console.log(
        'Existing non-deleted records:',
        existingRecords.map((r: any) => r.id),
      );

      // Mark pricing not in the payload as deleted (only for updates)
      if (existingIds.length > 0) {
        // Mark records that exist but are not in the payload as deleted
        const idsToDelete = existingRecords
          .map((r: any) => r.id)
          .filter((id: number) => !existingIds.includes(id));

        if (idsToDelete.length > 0) {
          console.log('Marking records as deleted:', idsToDelete);
          await tx.course_pricing.updateMany({
            where: {
              product_id: productId,
              id: { in: idsToDelete },
              is_deleted: false,
            },
            data: { is_deleted: true },
          });
        }
      } else if (existingRecords.length > 0) {
        // If no existing IDs in payload but there are existing records, mark all as deleted
        console.log('No existing IDs in payload, marking all existing as deleted');
        await tx.course_pricing.updateMany({
          where: {
            product_id: productId,
            is_deleted: false,
          },
          data: { is_deleted: true },
        });
      }

      const pricingData: any[] = [];

      for (const pricing of coursePricing) {
        console.log('Processing pricing:', JSON.stringify(pricing, null, 2));

        if (
          pricing.price_card_id === undefined ||
          pricing.price_card_id === null ||
          pricing.price_card_id === 0
        ) {
          console.log('Skipping pricing - missing price_card_id:', pricing);
          continue;
        }

        let pricingType = pricing.pricing_type;
        console.log('Initial pricing_type from input:', pricingType);

        if (!pricingType) {
          if (pricing.session_count && !pricing.days_per_week) {
            pricingType = 'SESSION_BASED';
            console.log('Inferred pricing_type as SESSION_BASED from session_count');
          } else if (pricing.days_per_week) {
            pricingType = 'WEEKLY';
            console.log('Inferred pricing_type as WEEKLY from days_per_week');
          }
        }

        if (!pricingType) {
          console.log('Skipping pricing - cannot determine pricing type:', pricing);
          continue;
        }

        console.log('Final determined pricing_type:', pricingType);

        if (
          pricingType === 'WEEKLY' &&
          (!pricing.days_per_week || pricing.days_per_week < 1 || pricing.days_per_week > 7)
        ) {
          console.log('Skipping pricing - invalid days_per_week for WEEKLY:', pricing);
          continue;
        }

        const updateData: any = {
          product_id: productId,
          price_card_id: Number(pricing.price_card_id),
          is_active: pricing.is_active !== undefined ? pricing.is_active : true,
          is_deleted: false,
        };

        if (pricingType === 'SESSION_BASED') {
          updateData.pricing_type = 'SESSION_BASED';
          updateData.days_per_week = null;
          updateData.session_count = 1;
        } else {
          updateData.pricing_type = 'WEEKLY';
          if (pricing.days_per_week !== undefined && pricing.days_per_week !== null) {
            updateData.days_per_week = Number(pricing.days_per_week);
          } else {
            updateData.days_per_week = null;
          }
          updateData.session_count = null;
        }

        console.log('Update data for pricing:', JSON.stringify(updateData, null, 2));

        if (pricing.id && pricing.id > 0) {
          try {
            const updated = await tx.course_pricing.update({
              where: { id: Number(pricing.id) },
              data: updateData,
            });
            console.log(
              'Updated course pricing:',
              pricing.id,
              'New pricing_type:',
              updated.pricing_type,
            );
          } catch (updateError: any) {
            console.error('Error updating course pricing:', updateError);
            pricingData.push(updateData);
          }
        } else {
          const whereClause: any = {
            product_id: productId,
            is_deleted: false,
          };

          if (pricingType === 'SESSION_BASED') {
            whereClause.pricing_type = 'SESSION_BASED';
          } else {
            if (pricing.days_per_week !== undefined && pricing.days_per_week !== null) {
              whereClause.days_per_week = Number(pricing.days_per_week);
            }
          }

          const existingRecord = await tx.course_pricing.findFirst({
            where: whereClause,
          });

          if (existingRecord) {
            console.log('Updating existing record instead of creating:', existingRecord.id);
            const updated = await tx.course_pricing.update({
              where: { id: existingRecord.id },
              data: updateData,
            });
            console.log(
              'Updated existing course pricing:',
              existingRecord.id,
              'New pricing_type:',
              updated.pricing_type,
            );
          } else {
            pricingData.push(updateData);
          }
        }
      }

      console.log(`Total new pricing records to create: ${pricingData.length}`);

      if (pricingData.length > 0) {
        for (const record of pricingData) {
          try {
            const createData: any = {
              product_id: record.product_id,
              price_card_id: record.price_card_id,
              is_active: record.is_active !== undefined ? record.is_active : true,
              is_deleted: record.is_deleted,
            };

            const recordPricingType =
              record.pricing_type ||
              (record.session_count && !record.days_per_week
                ? 'SESSION_BASED'
                : record.days_per_week
                  ? 'WEEKLY'
                  : null);

            if (recordPricingType === 'SESSION_BASED') {
              createData.pricing_type = 'SESSION_BASED';
              createData.days_per_week = null;
              createData.session_count = 1;
            } else {
              createData.pricing_type = 'WEEKLY';
              if (record.days_per_week !== null && record.days_per_week !== undefined) {
                createData.days_per_week = record.days_per_week;
              }
              createData.session_count = null;
            }

            const whereClause: any = {
              product_id: record.product_id,
              is_deleted: false,
            };

            if (recordPricingType === 'SESSION_BASED') {
              whereClause.pricing_type = 'SESSION_BASED';
            } else {
              if (record.days_per_week !== null && record.days_per_week !== undefined) {
                whereClause.days_per_week = record.days_per_week;
              }
            }

            const existing = await tx.course_pricing.findFirst({
              where: whereClause,
            });

            if (existing) {
              await tx.course_pricing.update({
                where: { id: existing.id },
                data: createData,
              });
              console.log('Updated existing course pricing:', existing.id);
            } else {
              await tx.course_pricing.create({
                data: createData,
              });
              console.log('Created course pricing:', createData);
            }
          } catch (individualError: any) {
            console.error('Error processing individual course pricing:', individualError);
            throw individualError;
          }
        }
      } else {
        console.log('No new pricing data to create after processing');
      }
    } catch (error: any) {
      console.error('Error upserting course pricing:', error);
      console.error('Error stack:', error.stack);
      throw new Error(`Failed to upsert course pricing. ${error.message || error}`);
    }
  }

  async getAllProducts(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit, location, sub_location } = user.data_scope;
    // const { page, limit, search, sort, is_all, is_limited, product_type, status } = params;
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'sku' }, { field: 'description' }],
      filterFields: [
        { key: 'product_type', field: 'product_type', type: 'string' },
        { key: 'status', field: 'status', type: 'string' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
      ],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'sku', field: 'sku' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.product,
    });

    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ status: 'PUBLISHED' });
    }

    const eventTiming =
      typeof query.event_timing === 'string' ? query.event_timing.trim().toUpperCase() : '';
    const now = new Date();
    const isUpcomingAsc = eventTiming === 'UPCOMING_EVENT_ASC';
    const isUpcomingDesc = eventTiming === 'UPCOMING_EVENT_DESC';
    const isPastCompleted = eventTiming === 'PAST_EVENT_COMPLETED';

    // Detect virtual sort by min(schedule.start_datetime) per product (computed in JS).
    const rawSort = typeof query.sort === 'string' ? query.sort.trim() : '';
    const parsedSortItems: { key: string; order: 'asc' | 'desc' }[] = rawSort
      ? rawSort.split(',').map((entry: string) => {
          const [k, o] = entry.split(':').map((s: string) => (s ?? '').trim());
          return { key: k, order: o === 'desc' ? 'desc' : 'asc' };
        })
      : [];
    const scheduleSortItem = parsedSortItems.find((s) => s.key === 'schedule');
    const isScheduleSort = Boolean(scheduleSortItem);
    const scheduleSortAsc = scheduleSortItem?.order !== 'desc';

    if (isUpcomingAsc || isUpcomingDesc) {
      queryWhere.AND.push({ product_type: 'EVENT' });
      queryWhere.AND.push({
        eventConfigs: {
          some: {
            is_deleted: false,
            is_active: true,
            start_datetime: { gte: now },
          },
        },
      });
    } else if (isPastCompleted) {
      // Event has at least one real occurrence (dated) in the past, and every active
      // non-deleted occurrence has a start_datetime strictly before now (no null / future rows).
      queryWhere.AND.push({ product_type: 'EVENT' });
      queryWhere.AND.push({
        eventConfigs: {
          some: {
            is_deleted: false,
            is_active: true,
            start_datetime: { lt: now, not: null },
          },
        },
      });
      queryWhere.AND.push({
        NOT: {
          eventConfigs: {
            some: {
              is_deleted: false,
              is_active: true,
              OR: [{ start_datetime: null }, { start_datetime: { gte: now } }],
            },
          },
        },
      });
    }

    // Handle business_unit_id from query parameter vs data scope
    const hasBusinessUnitIdInQuery = queryWhere.business_unit_id !== undefined;

    const where: any = {
      ...queryWhere,
      is_deleted: false,
      ...(isOrganizationUser(user.data_scope) ? { organization_id: organization } : {}),
      // Apply data scope business_unit_id filter only if no business_unit_id specified in query
      // If business_unit_id is specified in query, it takes precedence over data scope
      ...(isBusinessUnitUser(user.data_scope) && !hasBusinessUnitIdInQuery
        ? { business_unit_id: { in: business_unit } }
        : {}),
      ...(isLocationUser(user.data_scope) ? { location_id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { sub_location_id: { in: sub_location } } : {}),
    };

    const shouldUseScheduleAwareSort = isUpcomingAsc || isUpcomingDesc || isScheduleSort;
    const selectEventConfigsForTiming = isUpcomingAsc || isUpcomingDesc || isPastCompleted;

    const selectFields: any = query.is_limited
      ? {
          id: true,
          name: true,
          sku: true,
          product_type: true,
          status: true,
          business_unit_id: true,
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
          ...(selectEventConfigsForTiming
            ? {
                eventConfigs: {
                  where: {
                    is_deleted: false,
                    is_active: true,
                    start_datetime: { not: null },
                  },
                  select: { start_datetime: true },
                },
              }
            : {}),
        }
      : {
          id: true,
          name: true,
          sku: true,
          description: true,
          short_description: true,
          is_tax_inclusive: true,
          product_type: true,
          status: true,
          created_at: true,
          updated_at: true,
          ...(selectEventConfigsForTiming
            ? {
                eventConfigs: {
                  where: {
                    is_deleted: false,
                    is_active: true,
                    start_datetime: { not: null },
                  },
                  select: { start_datetime: true },
                },
              }
            : {}),
        };

    const [rawProducts, total] = await Promise.all([
      prisma.product.findMany({
        ...(shouldUseScheduleAwareSort ? {} : { skip, take }),
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.product.count({ where }),
    ]);

    let products = rawProducts as any[];

    // Will be populated either here (for schedule sort) or later (for display only).
    let scheduleRangeMap = new Map<
      number,
      { min_start: Date | null; max_end: Date | null }
    >();

    if (shouldUseScheduleAwareSort) {
      const safeSkip = skip ?? 0;
      const safeTake = take ?? 10;

      if (isScheduleSort) {
        // Sort by least schedule.start_datetime per product (across all matching rows).
        const allIds = products
          .map((p: any) => p?.id)
          .filter((id: unknown): id is number => typeof id === 'number');
        if (allIds.length > 0) {
          const rows = await prisma.schedule.groupBy({
            by: ['product_id'],
            where: {
              product_id: { in: allIds },
              is_deleted: false,
              is_active: true,
            },
            _min: { start_datetime: true },
            _max: { end_datetime: true, start_datetime: true },
          });
          for (const row of rows) {
            scheduleRangeMap.set(row.product_id, {
              min_start: row._min.start_datetime ?? null,
              max_end: row._max.end_datetime ?? row._max.start_datetime ?? null,
            });
          }
        }
        const scheduleSortKey = (row: any): number => {
          const range = scheduleRangeMap.get(row?.id);
          const start = range?.min_start ? new Date(range.min_start).getTime() : NaN;
          return Number.isFinite(start) ? start : Number.POSITIVE_INFINITY;
        };
        products = [...products].sort((a, b) => {
          const left = scheduleSortKey(a);
          const right = scheduleSortKey(b);
          return scheduleSortAsc ? left - right : right - left;
        });
      } else {
        const minUpcomingStart = (row: any): number => {
          const rows = Array.isArray(row?.eventConfigs) ? row.eventConfigs : [];
          const upcomingTimes = rows
            .map((c: any) => c?.start_datetime)
            .filter(Boolean)
            .map((d: Date | string) => new Date(d).getTime())
            .filter((t: number) => Number.isFinite(t) && t >= now.getTime());
          return upcomingTimes.length ? Math.min(...upcomingTimes) : Number.POSITIVE_INFINITY;
        };
        products = [...products].sort((a, b) => {
          const left = minUpcomingStart(a);
          const right = minUpcomingStart(b);
          return isUpcomingAsc ? left - right : right - left;
        });
      }

      products = products.slice(safeSkip, safeSkip + safeTake);
    }

    if (selectEventConfigsForTiming) {
      products = products.map(({ eventConfigs, ...rest }) => rest);
    }

    // Change products with status "PUBLISHED" to display "OPEN_TO_SALE" as their status text
    products = products.map(product => {
      if (product.status === "PUBLISHED") {
        return { ...product, status: "OPEN TO SALE" };
      }
      return product;
    });

    // Attach schedule range (earliest start_datetime → latest end_datetime) per product.
    // When sorting by `schedule`, the map is already populated for all matching rows above.
    const productIds = products
      .map((p: any) => p?.id)
      .filter((id: unknown): id is number => typeof id === 'number');

    const idsMissingRange = productIds.filter((id) => !scheduleRangeMap.has(id));

    if (idsMissingRange.length > 0) {
      const scheduleRanges = await prisma.schedule.groupBy({
        by: ['product_id'],
        where: {
          product_id: { in: idsMissingRange },
          is_deleted: false,
          is_active: true,
        },
        _min: { start_datetime: true },
        _max: { end_datetime: true, start_datetime: true },
      });
      for (const row of scheduleRanges) {
        scheduleRangeMap.set(row.product_id, {
          min_start: row._min.start_datetime ?? null,
          max_end: row._max.end_datetime ?? row._max.start_datetime ?? null,
        });
      }
    }

    const formatScheduleDate = (d: Date): string =>
      new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(d);

    const formatScheduleRange = (
      range: { min_start: Date | null; max_end: Date | null } | undefined,
    ): string => {
      if (!range || (!range.min_start && !range.max_end)) return '';
      const startStr = range.min_start ? formatScheduleDate(range.min_start) : '';
      const endStr = range.max_end ? formatScheduleDate(range.max_end) : '';
      if (startStr && endStr) {
        if (startStr === endStr) return startStr;
        return `${startStr} - ${endStr}`;
      }
      return startStr || endStr;
    };

    products = products.map((product: any) => ({
      ...product,
      schedule: formatScheduleRange(scheduleRangeMap.get(product.id)),
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Events',
        key: 'products',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'product_type',
            label: 'Product Type',
            type: 'string',
            options: [
              { label: 'Single', value: 'SINGLE' },
              // { label: 'Bundle', value: 'BUNDLE' },
              // { label: 'Course', value: 'COURSE' },
              // { label: 'Private Session', value: 'PRIVATE_SESSION' },
              { label: 'Event', value: 'EVENT' },
              // { label: 'Cash Card', value: 'CASH_CARD' },
            ],
          },
          {
            key: 'status',
            label: 'Status',
            type: 'string',
            options: [
              { label: 'Draft', value: 'DRAFT' },
              // { label: 'Published', value: 'PUBLISHED' },
              { label: 'Open To Sale', value: 'PUBLISHED' },
              { label: 'Sale Opening Soon', value: 'SALE_OPENING_SOON' },
              { label: 'Open to Register', value: 'OPEN_TO_REGISTER' },
              { label: 'Archived', value: 'ARCHIVED' },
              { label: 'Private', value: 'PRIVATE' },
            ],
          },
          {
            key: 'event_timing',
            label: 'Event Timing',
            type: 'string',
            options: [
              { label: 'Upcoming Event ASC', value: 'UPCOMING_EVENT_ASC' },
              { label: 'Upcoming Event DESC', value: 'UPCOMING_EVENT_DESC' },
              { label: 'Completed / Past Event', value: 'PAST_EVENT_COMPLETED' },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'sku',
          title: 'SKU',
          type: 'text',
          width: 120,
          sortable: true,
        },
        {
          key: 'product_type',
          title: 'Type',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'status',
          title: 'Status',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'schedule',
          title: 'Schedule',
          type: 'text',
          width: 200,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: products,
    };

    return { products: dataToSend, total };
  }

  async getProductById(id: number) {
    const productData = await prisma.product.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
          select: {
            id: true,
            imageUrl: true,
            imageSetId: true,
            isPrimary: true,
            sortOrder: true,
          },
        },
        product_addon: {
          include: {
            addon: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        product_attribute_value: {
          include: {
            attribute: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
        prices: true,
        bundles: {
          select: {
            id: true,
            quantity: true,
            child_product_id: true,
            childProduct: {
              select: {
                id: true,
                name: true,
                description: true,
                images: {
                  select: {
                    imageUrl: true,
                  },
                },
              },
            },
          },
        },
        productDistributionChannels: true,
        productTimeSlots: {
          where: { is_deleted: false },
        },
        courseInstructors: {
          where: { is_deleted: false },
          select: {
            id: true,
            instructor_id: true,
            is_active: true,
          },
        },
        courseModules: {
          where: { is_deleted: false },
          orderBy: { sort_order: 'asc' },
          select: {
            id: true,
            title: true,
            description: true,
            content: true,
            module_number: true,
            learning_objectives: true,
            resources: true,
            sort_order: true,
            is_active: true,
            created_at: true,
            updated_at: true,
          },
        },
        courseSessions: {
          where: { is_deleted: false },
          select: {
            id: true,
            time_slot_id: true,
            attribute_id: true,
            instructor_id: true,
            session_dates: true,
            days_of_week: true,
            excluded_dates: true,
            is_active: true,
          },
        },
        coursePricings: {
          where: { is_deleted: false },
          select: {
            id: true,
            days_per_week: true,
            session_count: true,
            pricing_type: true,
            price_card_id: true,
            is_active: true,
          },
        },
        privateSessionConfigs: {
          where: { is_deleted: false },
          select: {
            id: true,
            linked_product_id: true,
            price_card_id: true,
            pricing_type: true,
            min_duration: true,
            max_duration: true,
            min_enrollment: true,
            max_enrollment: true,
            is_active: true,
            instructor_id: true,
            attribute_id: true,
          },
        },
        cashCardConfig: {
          where: { is_deleted: false },
          select: {
            id: true,
            cash_card_id: true,
            validity_days: true,
            terms_and_conditions: true,
            max_cards_per_transaction: true,
          },
        },
        eventConfigs: {
          where: { is_deleted: false },
          select: {
            id: true,
            schedule_id: true,
            name: true,
            description: true,
            start_datetime: true,
            end_datetime: true,
            det_performance_code: true,
            det_datetime_verification_status: true,
            price_card_id: true,
            screen_id: true,
            layout_id: true,
            is_seat_booking_enabled: true,
            registration_start_date: true,
            registration_end_date: true,
            is_active: true,
            schedule: {
              select: {
                scheduleSaleChannelOverrides: {
                  where: { is_deleted: false, is_active: true },
                  orderBy: { sale_channel_id: 'asc' as const },
                  select: {
                    sale_channel_id: true,
                    distributor_ids: true,
                  },
                },
              },
            },
          },
        },
        eventCastAndCrews: {
          where: { is_deleted: false },
          orderBy: { sort_order: 'asc' },
          select: {
            id: true,
            cast_and_crew_id: true,
            stage_name: true,
            sort_order: true,
            is_active: true,
          },
        },
        eventTimelines: {
          where: { is_deleted: false },
          orderBy: { sort_order: 'asc' },
          select: {
            id: true,
            title: true,
            description: true,
            duration: true,
            sort_order: true,
            is_active: true,
          },
        },
        eventGalleries: {
          where: { is_deleted: false },
          orderBy: { sort_order: 'asc' },
          select: {
            id: true,
            image_url: true,
            sort_order: true,
            is_active: true,
          },
        },
        event_series: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        eventOrganisers: {
          where: { is_deleted: false },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            organiser_id: true,
            organiser: {
              select: {
                id: true,
                username: true,
                first_name: true,
                last_name: true,
                email: true,
              },
            },
          },
        },
        productEventPresenters: {
          where: { is_deleted: false },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            presenter_id: true,
            presenter: {
              select: {
                id: true,
                name: true,
                sort_order: true,
                is_active: true,
              },
            },
          },
        },
        productTranslations: {
          include: {
            language: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
      } as any,
    });

    if (!productData) {
      throw new Error('Product was not found');
    }

    const bundleItems = await prisma.bundle.findMany({
      where: {
        parent_product_id: productData.id,
      },
      include: {
        childProduct: {
          select: {
            id: true,
            name: true,
            description: true,
            images: {
              select: {
                imageUrl: true,
              },
            },
          },
        },
      },
    });

    const productDataAny = productData as any;
    const product: any = {
      id: productDataAny.id,
      name: productDataAny.name,
      slug: productDataAny.slug,
      description: productDataAny.description,
      shortDescription: productDataAny.short_description,
      sku: productDataAny.sku,
      base_price_card_id: productDataAny.base_price_card_id,
      is_tax_inclusive: productDataAny.is_tax_inclusive,
      enable_courier: productDataAny.enable_courier ?? false,
      product_type: productDataAny.product_type,
      status: productDataAny.status,
      has_draft_password: Boolean(productDataAny.draft_password),
      private_sessions:
        productDataAny.private_sessions ?? productDataAny.product_type === 'PRIVATE_SESSION',
      business_unit_id: productDataAny.business_unit_id,
      location_id: productDataAny.location_id,
      sub_location_id: productDataAny.sub_location_id,
      images:
        productDataAny.images?.map((img: any) => ({
          id: img.id,
          imageUrl: img.imageUrl,
          imageSetId: img.imageSetId,
          isPrimary: img.isPrimary,
          sortOrder: img.sortOrder,
        })) || [],
      category_id: productDataAny.category?.id || null,
      addons: productDataAny.product_addon?.map((pa: any) => pa.addon_id) || [],
      addon_schedule_stocks: [],
      attributes: productDataAny.product_attribute_value?.map((pav: any) => pav.attribute_id) || [],
      bundle_items:
        bundleItems.map(bundle => ({
          product_id: bundle.child_product_id,
          name: bundle.childProduct.name,
          description: bundle.childProduct.description ?? null,
          image_url: bundle.childProduct.images?.[0]?.imageUrl ?? null,
          quantity: bundle.quantity,
        })) || [],
      product_prices:
        productDataAny.prices?.map((price: any) => ({
          sale_channel_id: price.sale_channel_id,
          price_card_id: price.price_card_id,
          is_active: price.is_active,
        })) || [],

      distribution_channel:
        productDataAny.productDistributionChannels?.map((dc: any) => ({
          business_unit_id: dc.business_unit_id,
          location_id: dc.location_id ?? null,
          sub_location_id: dc.sub_location_id ?? null,
        })) || [],
      product_time_slots:
        productDataAny.productTimeSlots?.map((ts: any) => ts.time_slot_range_id) || [],
      product_translations: (productDataAny.productTranslations || []).map((t: any) => ({
        id: t.id,
        language_id: t.language_id,
        language_code: t.language?.code ?? undefined,
        language_name: t.language?.name ?? undefined,
        name: t.name,
        description: t.description ?? null,
        short_description: t.short_description ?? null,
        event_terms_and_conditions: t.event_terms_and_conditions ?? null,
        event_dress_code_description: t.event_dress_code_description ?? null,
        event_timeline_heading: t.event_timeline_heading ?? null,
        event_timeline_subheading: t.event_timeline_subheading ?? null,
        event_timeline_programme: t.event_timeline_programme ?? null,
        event_cast_and_crew_description: t.event_cast_and_crew_description ?? null,
        event_thumbnail_url: t.event_thumbnail_url ?? null,
        event_media_url: t.event_media_url ?? null,
        event_seo_title: t.event_seo_title ?? null,
        event_seo_description: t.event_seo_description ?? null,
        event_seo_keywords: t.event_seo_keywords ?? [],
        event_seo_image_url: t.event_seo_image_url ?? null,
        event_seo_image_alt_text: t.event_seo_image_alt_text ?? null,
      })),
    };

    // Add COURSE-specific fields if product_type is COURSE
    if ((productDataAny.product_type as string) === 'COURSE') {
      const courseData = productDataAny;
      product.thumbnail_url = courseData.thumbnail_url;
      product.min_age = courseData.min_age;
      product.max_age = courseData.max_age;
      product.skill_level = courseData.skill_level;
      product.prerequisites = courseData.prerequisites || [];
      product.format = courseData.format;
      product.learning_objectives = courseData.learning_objectives || [];
      product.materials_included = courseData.materials_included || [];
      product.materials_required = courseData.materials_required || [];
      product.is_featured = courseData.is_featured ?? false;
      product.accessibility_notes = courseData.accessibility_notes;
      // Course session fields
      product.is_virtual = courseData.is_virtual ?? false;
      product.meeting_link = courseData.meeting_link;
      product.meeting_platform = courseData.meeting_platform;
      product.max_capacity = courseData.max_capacity;
      product.instructor_notes = courseData.instructor_notes;
      product.participant_notes = courseData.participant_notes;
      product.start_date = courseData.start_date;
      product.end_date = courseData.end_date;
      product.registration_start = courseData.registration_start;
      product.registration_end = courseData.registration_end;
      product.course_type = courseData.course_type;
      product.total_days = courseData.total_days ?? 1;
      product.days_of_week = courseData.days_of_week;
      // Course modules
      product.instructors =
        productDataAny.courseInstructors?.map((ci: any) => ci.instructor_id) || [];
      product.course_modules = courseData.courseModules
        ? courseData.courseModules
            .filter((m: any) => !m.is_deleted)
            .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
            .map((m: any) => ({
              id: m.id,
              title: m.title,
              description: m.description,
              content: m.content,
              module_number: m.module_number,
              learning_objectives: m.learning_objectives || [],
              resources: m.resources || [],
              sort_order: m.sort_order,
              is_active: m.is_active,
            }))
        : [];

      product.course_sessions = productDataAny.courseSessions
        ? productDataAny.courseSessions.map((cs: any) => {
            const session: any = {
              id: cs.id,
              time_slots: cs.time_slot_id ?? undefined,
              attributes: cs.attribute_id ?? undefined,
              instructors: cs.instructor_id ?? undefined,
              is_active: cs.is_active !== undefined ? cs.is_active : true,
            };

            if (cs.session_dates && cs.session_dates.length > 0) {
              session.use_dates = true;
              session.dates = cs.session_dates.map((d: Date) => {
                const date = new Date(d);
                return date.toISOString().split('T')[0];
              });
            } else {
              session.dates = [];
            }

            if (cs.days_of_week && cs.days_of_week.length > 0) {
              session.days_of_week = cs.days_of_week;
            } else {
              session.days_of_week = [];
            }

            if (cs.excluded_dates && cs.excluded_dates.length > 0) {
              session.excluded_dates = cs.excluded_dates.map((d: Date) => {
                const date = new Date(d);
                return date.toISOString().split('T')[0];
              });
            } else {
              session.excluded_dates = [];
            }

            if (!session.use_dates) {
              session.use_dates = false;
            }

            return session;
          })
        : [];
      product.course_pricing = productDataAny.coursePricings
        ? productDataAny.coursePricings.map((cp: any) => ({
            id: cp.id,
            days_per_week: cp.days_per_week,
            session_count: cp.session_count,
            pricing_type: cp.pricing_type,
            price_card_id: cp.price_card_id,
            is_active: cp.is_active !== undefined ? cp.is_active : true,
          }))
        : [];
    }

    // Add private session configs when private_sessions is true or product_type is PRIVATE_SESSION
    if (
      productDataAny.private_sessions === true ||
      (productDataAny.product_type as string) === 'PRIVATE_SESSION'
    ) {
      product.private_session_configs = productDataAny.privateSessionConfigs
        ? productDataAny.privateSessionConfigs.map((psc: any) => ({
            id: psc.id,
            product_id: psc.linked_product_id,
            price_card_id: psc.price_card_id,
            pricing_type: psc.pricing_type,
            min_duration: psc.min_duration ?? null,
            max_duration: psc.max_duration ?? null,
            min_enrollment: psc.min_enrollment,
            max_enrollment: psc.max_enrollment,
            is_active: psc.is_active !== undefined ? psc.is_active : true,
            instructor_id: psc.instructor_id ?? null,
            attribute_id: psc.attribute_id ?? null,
          }))
        : [];
    }

    if ((productDataAny.product_type as string) === 'CASH_CARD') {
      const cfg = productDataAny.cashCardConfig;
      product.cash_card_config = cfg
        ? {
            id: cfg.id,
            cash_card_id: cfg.cash_card_id ?? null,
            validity_days: cfg.validity_days ?? null,
            terms_and_conditions: cfg.terms_and_conditions ?? null,
            max_cards_per_transaction: cfg.max_cards_per_transaction ?? null,
          }
        : null;
    }

    if ((productDataAny.product_type as string) === 'EVENT') {
      product.event_season_id = productDataAny.event_season_id ?? null;
      product.forecast_capacity = productDataAny.forecast_capacity ?? 0;
      product.breakeven_capacity = productDataAny.breakeven_capacity ?? 0;
      product.forecast_amount = productDataAny.forecast_amount != null
        ? Number(productDataAny.forecast_amount)
        : 0;
      product.breakeven_amount = productDataAny.breakeven_amount != null
        ? Number(productDataAny.breakeven_amount)
        : 0;
      product.screen_id = productDataAny.screen_id ?? null;
      product.is_grouping = productDataAny.is_grouping ?? false;
      product.event_series_id = productDataAny.event_series_id ?? null;
      product.event_organisers = productDataAny.eventOrganisers?.length
        ? productDataAny.eventOrganisers.map((eo: any) => ({
            id: eo.id,
            organiser_id: eo.organiser_id,
            name: eo.organiser
              ? this.formatUserDisplayName(eo.organiser)
              : `User #${eo.organiser_id}`,
            username: eo.organiser?.username ?? null,
            email: eo.organiser?.email ?? null,
          }))
        : [];
      product.event_presenters = productDataAny.productEventPresenters?.length
        ? productDataAny.productEventPresenters.map((ep: any) => ({
            id: ep.id,
            presenter_id: ep.presenter_id,
            name: ep.presenter?.name ?? `Presenter #${ep.presenter_id}`,
          }))
        : [];
      product.event_default_duration = productDataAny.event_default_duration ?? null;
      product.screen_id = productDataAny.screen_id ?? null;
      product.default_layout_id = productDataAny.default_layout_id ?? null;
      product.event_terms_and_conditions = productDataAny.event_terms_and_conditions ?? null;
      product.event_dress_code_description = productDataAny.event_dress_code_description ?? null;
      product.event_dress_code_image_url = productDataAny.event_dress_code_image_url ?? null;
      product.event_timeline_heading = productDataAny.event_timeline_heading ?? null;
      product.event_timeline_subheading = productDataAny.event_timeline_subheading ?? null;
      product.event_timeline_programme = productDataAny.event_timeline_programme ?? null;
      product.event_cast_and_crew_description =
        productDataAny.event_cast_and_crew_description ?? null;
      product.event_thumbnail_url = productDataAny.event_thumbnail_url ?? null;
      product.event_media_url = productDataAny.event_media_url ?? null;
      product.event_tags = productDataAny.event_tags ?? null;
      product.event_seo_title = productDataAny.event_seo_title ?? null;
      product.event_seo_description = productDataAny.event_seo_description ?? null;
      product.event_seo_keywords = productDataAny.event_seo_keywords ?? [];
      product.event_seo_image_url = productDataAny.event_seo_image_url ?? null;
      product.event_seo_image_alt_text = productDataAny.event_seo_image_alt_text ?? null;
      product.event_configs = productDataAny.eventConfigs
        ? productDataAny.eventConfigs.map((ec: any) => ({
            id: ec.id,
            schedule_id: ec.schedule_id ?? null,
            name: ec.name ?? null,
            description: ec.description ?? null,
            start_datetime: ec.start_datetime ?? null,
            end_datetime: ec.end_datetime ?? null,
            det_performance_code: ec.det_performance_code ?? null,
            det_datetime_verification_status: ec.det_datetime_verification_status ?? false,
            price_card_id: ec.price_card_id,
            screen_id: ec.screen_id ?? null,
            layout_id: ec.layout_id ?? null,
            is_seat_booking_enabled: ec.is_seat_booking_enabled ?? false,
            registration_start_date: ec.registration_start_date ?? null,
            registration_end_date: ec.registration_end_date ?? null,
            pos_sales_cutoff_datetime: ec.pos_sales_cutoff_datetime ?? null,
            is_active: ec.is_active ?? true,
            schedule_sale_channel_overrides: Array.isArray(
              ec.schedule?.scheduleSaleChannelOverrides,
            )
              ? ec.schedule.scheduleSaleChannelOverrides.map((o: any) => ({
                  sale_channel_id: o.sale_channel_id,
                  distributor_ids: Array.isArray(o.distributor_ids)
                    ? o.distributor_ids
                    : [],
                }))
              : [],
          }))
        : [];
      product.event_cast_and_crew = productDataAny.eventCastAndCrews
        ? [...productDataAny.eventCastAndCrews]
            .sort((a: any, b: any) => {
              const ao = a.sort_order ?? 0;
              const bo = b.sort_order ?? 0;
              if (ao !== bo) return ao - bo;
              return (a.id ?? 0) - (b.id ?? 0);
            })
            .map((r: any) => ({
              id: r.id,
              cast_and_crew_id: r.cast_and_crew_id,
              stage_name: r.stage_name ?? null,
              sort_order: r.sort_order,
              is_active: r.is_active ?? true,
            }))
        : [];
      product.event_timeline = productDataAny.eventTimelines
        ? [...productDataAny.eventTimelines]
            .sort((a: any, b: any) => {
              const ao = a.sort_order ?? 0;
              const bo = b.sort_order ?? 0;
              if (ao !== bo) return ao - bo;
              return (a.id ?? 0) - (b.id ?? 0);
            })
            .map((r: any) => ({
              id: r.id,
              title: r.title,
              description: r.description ?? null,
              duration: r.duration,
              sort_order: r.sort_order,
              is_active: r.is_active ?? true,
            }))
        : [];
      product.event_gallery = productDataAny.eventGalleries
        ? [...productDataAny.eventGalleries]
            .sort((a: any, b: any) => {
              const ao = a.sort_order ?? 0;
              const bo = b.sort_order ?? 0;
              if (ao !== bo) return ao - bo;
              return (a.id ?? 0) - (b.id ?? 0);
            })
            .map((r: any) => ({
              id: r.id,
              image_url: r.image_url,
              sort_order: r.sort_order,
              is_active: r.is_active ?? true,
            }))
        : [];
    }

    if ((productDataAny.product_type as string) === 'EVENT') {
      const eventScheduleIds: number[] = [];
      const seenEventScheduleIds = new Set<number>();
      for (const ec of (product.event_configs || []) as Array<{
        schedule_id?: number | null;
      }>) {
        const scheduleId = ec.schedule_id;
        if (
          typeof scheduleId === 'number' &&
          scheduleId > 0 &&
          !seenEventScheduleIds.has(scheduleId)
        ) {
          seenEventScheduleIds.add(scheduleId);
          eventScheduleIds.push(scheduleId);
        }
      }

      const addonScheduleStocks = await prisma.addon_schedule_stock.findMany({
        where: {
          product_id: productDataAny.id,
          is_deleted: false,
        },
        orderBy: [{ addon_id: 'asc' }, { schedule_id: 'asc' }],
      });

      const soldByKey =
        eventScheduleIds.length > 0
          ? await getEventAddonSoldQuantitiesByKey(
              prisma,
              [productDataAny.id],
              eventScheduleIds,
            )
          : new Map<string, number>();

      const stocksByAddon = new Map<
        number,
        Array<{
          schedule_id: number;
          stock: number;
          is_active: boolean;
          sold_quantity: number;
          available_quantity: number;
        }>
      >();
      for (const row of addonScheduleStocks) {
        const stockKey = `${row.product_id}:${row.schedule_id}:${row.addon_id}`;
        const sold = soldByKey.get(stockKey) ?? 0;
        const isActive = row.is_active !== false;
        const available = isActive ? Math.max(0, row.stock - sold) : 0;
        const current = stocksByAddon.get(row.addon_id) ?? [];
        current.push({
          schedule_id: row.schedule_id,
          stock: row.stock,
          is_active: row.is_active,
          sold_quantity: sold,
          available_quantity: available,
        });
        stocksByAddon.set(row.addon_id, current);
      }
      const addonScheduleSold: Record<string, number> = {};
      for (const [key, qty] of soldByKey) {
        const [, scheduleId, addonId] = key.split(':');
        if (scheduleId && addonId) {
          addonScheduleSold[`${addonId}:${scheduleId}`] = qty;
        }
      }
      product.addon_schedule_sold = addonScheduleSold;

      product.addon_schedule_stocks = Array.from(stocksByAddon.entries()).map(
        ([addon_id, schedule_stocks]) => ({
          addon_id,
          schedule_stocks,
        }),
      );

      const eventAddonSortRows = await prisma.event_addon_sort.findMany({
        where: { product_id: productDataAny.id },
        orderBy: [{ sort_order: 'asc' }, { addon_id: 'asc' }],
        select: { addon_id: true, sort_order: true },
      });
      product.event_addon_sorts = eventAddonSortRows.map(
        (row: { addon_id: number; sort_order: number }) => ({
          addon_id: row.addon_id,
          sort_order: row.sort_order,
        }),
      );

      const scheduleIdsWithBookings = await getEventScheduleIdsWithBookings(
        prisma,
        productDataAny.id,
        eventScheduleIds,
        soldByKey,
      );
      const scheduleIdsWithSeatLayoutBookings =
        await getEventScheduleIdsWithSeatLayoutBookings(
          prisma,
          productDataAny.id,
          eventScheduleIds,
        );
      const productLevelBooking = await productHasAnyBookings(
        prisma,
        productDataAny.id,
      );
      const eventBookingDone = eventHasBookings(
        scheduleIdsWithBookings,
        productLevelBooking,
      );
      product.booking_done = eventBookingDone;
      product.bookingDone = eventBookingDone;
      if (Array.isArray(product.event_configs)) {
        product.event_configs = (
          product.event_configs as Array<{
            schedule_id?: number | null;
            booking_done?: boolean;
            bookingDone?: boolean;
            seat_layout_booking_done?: boolean;
            seatLayoutBookingDone?: boolean;
            [key: string]: unknown;
          }>
        ).map((ec) => {
          const scheduleBookingDone = scheduleHasBookings(
            scheduleIdsWithBookings,
            ec.schedule_id,
          );
          const seatLayoutBookingDone = scheduleHasSeatLayoutBookings(
            scheduleIdsWithSeatLayoutBookings,
            ec.schedule_id,
          );
          return {
            ...ec,
            booking_done: scheduleBookingDone,
            bookingDone: scheduleBookingDone,
            seat_layout_booking_done: seatLayoutBookingDone,
            seatLayoutBookingDone: seatLayoutBookingDone,
          };
        });
      }
    }

    return product;
  }

  async createProduct(organization_id: number, payload: CreateProductPayload) {
    console.log('createProduct - course_pricing in payload:', {
      hasCoursePricing: payload.course_pricing !== undefined,
      coursePricingValue: payload.course_pricing,
      productType: payload.product_type,
    });
    console.log('createProduct - course_pricing in payload:', {
      hasCoursePricing: payload.course_pricing !== undefined,
      coursePricingValue: payload.course_pricing,
      productType: payload.product_type,
    });
    const {
      name,
      description,
      shortDescription,
      base_price_card_id,
      is_tax_inclusive = true,
      enable_courier = false,
      product_type,
      status = 'DRAFT',
      business_unit_id,
      location_id,
      sub_location_id,
      images,
      category_id,
      addons,
      addon_schedule_stocks,
      attributes,
      bundle_items,
      product_prices,
      product_time_slots,
      instructors,
      distribution_channel,
      // COURSE-specific fields
      thumbnail_url,
      min_age,
      max_age,
      skill_level,
      prerequisites,
      format,
      learning_objectives,
      materials_included,
      materials_required,
      is_featured,
      accessibility_notes,
      // Course session fields
      is_virtual,
      meeting_link,
      meeting_platform,
      max_capacity,
      instructor_notes,
      participant_notes,
      start_date,
      end_date,
      registration_start,
      registration_end,
      course_type,
      total_days,
      days_of_week,
      // Course modules
      screen_id,
      course_modules,

    } = payload;

    // Validate business_unit_id is required for SKU generation
    if (!business_unit_id) {
      throw new Error('A business unit is required to generate the SKU');
    }

    // Get business unit code
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
      select: {
        code: true,
      },
    });

    if (!businessUnit || !businessUnit.code) {
      throw new Error('Business unit was not found or is missing a code');
    }

    // Validate category exist
    if (category_id) {
      const category = await prisma.category.findFirst({
        where: { id: category_id, is_deleted: false, is_active: true },
      });
      if (!category) {
        throw new Error('Category was not found');
      }
    }

    // Validate addons exist
    if (addons && addons.length > 0) {
      const addonCount = await prisma.addon.count({
        where: {
          id: { in: addons },
          is_deleted: false,
        },
      });

      if (addonCount !== addons.length) {
        throw new Error('One or more addons were not found');
      }
    }

    // Validate attributes exist
    if (attributes && attributes.length > 0) {
      const attributeCount = await prisma.attribute.count({
        where: {
          id: { in: attributes },
          is_deleted: false,
        },
      });

      if (attributeCount !== attributes.length) {
        throw new Error('One or more attributes were not found');
      }
    }

    // Validate bundle items if product type is BUNDLE
    if (product_type === 'BUNDLE' && bundle_items && bundle_items.length > 0) {
      for (const item of bundle_items) {
        if (item.product_id) {
          const bundleProduct = await prisma.product.findFirst({
            where: {
              id: item.product_id,
              is_deleted: false,
            },
          });

          if (!bundleProduct) {
            throw new Error('Bundle product was not found');
          }
        }
      }
    }

    // Validate time slot ranges exist
    if (product_time_slots && product_time_slots.length > 0) {
      const timeSlotRangeCount = await prisma.time_slot_range.count({
        where: { id: { in: product_time_slots } },
      });

      if (timeSlotRangeCount !== product_time_slots.length) {
        throw new Error('One or more time slot ranges were not found');
      }
    }

    // Validate time slot instructors
    if (instructors && instructors.length > 0) {
      const instructorCount = await prisma.users.count({
        where: {
          id: { in: instructors },
          is_instructor: true,
          is_deleted: false,
        },
      });

      if (instructorCount !== instructors.length) {
        throw new Error('One or more instructors were not found or are not valid instructors');
      }
    }

    const slug = await resolveUniqueSlug(slugify(name), async candidate => {
      const existing = await prisma.product.findFirst({
        where: { slug: candidate, is_deleted: false },
        select: { id: true },
      });
      return existing != null;
    });

    this.assertPublishRequirements({
      status,
      product_type,
      base_price_card_id: base_price_card_id ?? null,
      category_id: category_id ?? null,
      event_thumbnail_url: (payload as any).event_thumbnail_url ?? null,
      product_prices:
        (product_prices ?? []).map(price => ({
          sale_channel_id: price.sale_channel_id,
          price_card_id: price.price_card_id ?? base_price_card_id ?? null,
          is_active: price.is_active ?? true,
        })) ?? [],
    });

    // Prepare base product data (without SKU - will be added inside transaction)
    const baseProductData: any = {
      organization_id,
      name,
      slug,
      description: description ?? null,
      short_description: shortDescription ?? null,
      base_price_card_id,
      is_tax_inclusive,
      enable_courier,
      product_type,
      status,
      is_deleted: false,
      private_sessions: (payload as any).private_sessions ?? false,
      business_unit_id: business_unit_id ?? null,
      location_id: location_id ?? null,
      sub_location_id: sub_location_id ?? null,
      category_id: category_id ?? null,
    };

    // Add COURSE-specific fields only when product_type is COURSE
    if (product_type === 'COURSE') {
      if (thumbnail_url !== undefined) baseProductData.thumbnail_url = thumbnail_url ?? null;
      if (min_age !== undefined) baseProductData.min_age = min_age ?? null;
      if (max_age !== undefined) baseProductData.max_age = max_age ?? null;
      if (skill_level !== undefined) baseProductData.skill_level = skill_level;
      if (prerequisites !== undefined) baseProductData.prerequisites = prerequisites ?? [];
      if (format !== undefined) baseProductData.format = format;
      if (learning_objectives !== undefined)
        baseProductData.learning_objectives = learning_objectives ?? [];
      if (materials_included !== undefined)
        baseProductData.materials_included = materials_included ?? [];
      if (materials_required !== undefined)
        baseProductData.materials_required = materials_required ?? [];
      if (is_featured !== undefined) baseProductData.is_featured = is_featured ?? false;
      if (accessibility_notes !== undefined)
        baseProductData.accessibility_notes = accessibility_notes ?? null;
      // Course session fields
      if (is_virtual !== undefined) baseProductData.is_virtual = is_virtual ?? false;
      if (meeting_link !== undefined) baseProductData.meeting_link = meeting_link ?? null;
      if (meeting_platform !== undefined)
        baseProductData.meeting_platform = meeting_platform ?? null;
      if (max_capacity !== undefined) baseProductData.max_capacity = max_capacity ?? null;
      if (instructor_notes !== undefined)
        baseProductData.instructor_notes = instructor_notes ?? null;
      if (participant_notes !== undefined)
        baseProductData.participant_notes = participant_notes ?? null;
      if (start_date !== undefined)
        baseProductData.start_date = start_date ? new Date(start_date) : null;
      if (end_date !== undefined) baseProductData.end_date = end_date ? new Date(end_date) : null;
      if (registration_start !== undefined)
        baseProductData.registration_start = registration_start
          ? new Date(registration_start)
          : null;
      if (registration_end !== undefined)
        baseProductData.registration_end = registration_end ? new Date(registration_end) : null;
      if (course_type !== undefined) baseProductData.course_type = course_type;
      if (total_days !== undefined) baseProductData.total_days = total_days ?? 1;
      if (days_of_week !== undefined) baseProductData.days_of_week = days_of_week ?? [];
      if (screen_id !== undefined) baseProductData.screen_id = screen_id ?? null;
    }

    if (product_type === 'EVENT') {
      const seriesId = payload.event_series_id;
      if (seriesId != null) {
        const series = await prisma.event_series.findFirst({
          where: {
            id: seriesId,
            is_deleted: false,
            business_unit_id: business_unit_id,
          },
        });
        if (!series) {
          throw new Error('Event series was not found for this business unit');
        }
      }
      baseProductData.is_grouping = payload.is_grouping ?? false;
      baseProductData.event_series_id = payload.event_series_id ?? null;
      baseProductData.event_default_duration = payload.event_default_duration ?? null;
      if (payload.screen_id != null) {
        if (!business_unit_id) {
          throw new Error('Business unit is required when assigning a default screen');
        }
        const scr = await prisma.screen.findFirst({
          where: {
            id: payload.screen_id,
            is_deleted: false,
            business_unit_id: business_unit_id,
          },
        });
        if (!scr) {
          throw new Error('Default screen was not found for this business unit');
        }
        baseProductData.screen_id = payload.screen_id;
      } else {
        baseProductData.screen_id = null;
      }
      baseProductData.default_layout_id = await this.resolveDefaultLayoutIdForEvent(
        business_unit_id,
        baseProductData.screen_id,
        payload.default_layout_id ?? null,
      );
      baseProductData.event_terms_and_conditions = payload.event_terms_and_conditions ?? null;
      baseProductData.event_dress_code_description = payload.event_dress_code_description ?? null;
      baseProductData.event_dress_code_image_url = payload.event_dress_code_image_url ?? null;
      baseProductData.event_timeline_heading = payload.event_timeline_heading ?? null;
      baseProductData.event_timeline_subheading = payload.event_timeline_subheading ?? null;
      baseProductData.event_timeline_programme = payload.event_timeline_programme ?? null;
      baseProductData.event_cast_and_crew_description =
        payload.event_cast_and_crew_description ?? null;
      baseProductData.event_thumbnail_url = payload.event_thumbnail_url ?? null;
      baseProductData.event_media_url = payload.event_media_url ?? null;
      baseProductData.event_tags = payload.event_tags ?? null;
      baseProductData.event_seo_title = payload.event_seo_title ?? null;
      baseProductData.event_seo_description = payload.event_seo_description ?? null;
      baseProductData.event_seo_keywords = payload.event_seo_keywords ?? [];
      baseProductData.event_seo_image_url = payload.event_seo_image_url ?? null;
      baseProductData.event_seo_image_alt_text = payload.event_seo_image_alt_text ?? null;
      baseProductData.event_season_id = payload.event_season_id ?? null;
      baseProductData.forecast_capacity = payload.forecast_capacity ?? 0;
      baseProductData.breakeven_capacity = payload.breakeven_capacity ?? 0;
      baseProductData.forecast_amount = payload.forecast_amount ?? 0;
      baseProductData.breakeven_amount = payload.breakeven_amount ?? 0;
    }

    const draftPwdRaw =
      typeof (payload as any).draft_password === 'string'
        ? String((payload as any).draft_password).trim()
        : '';
    if (draftPwdRaw && draftPwdRaw !== '****') {
      if (status !== 'DRAFT') {
        throw new Error('A draft password can only be set when the product status is Draft');
      }
      baseProductData.draft_password = await bcrypt.hash(draftPwdRaw, config.BCRYPT_ROUNDS);
    } else {
      baseProductData.draft_password = null;
    }

    // Retry loop for handling SKU conflicts
    let product;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        product = await prisma.$transaction(async tx => {
          // Generate SKU inside transaction, scoped to this org + business unit prefix
          const skuPrefix = `${businessUnit.code}-`;
          const lastProduct = await tx.product.findFirst({
            where: {
              organization_id,
              is_deleted: false,
              sku: { startsWith: skuPrefix },
            },
            orderBy: { created_at: 'desc' },
            select: { sku: true },
          });

          let nextNumber = 1;
          if (lastProduct?.sku) {
            const match = lastProduct.sku.match(/-(\d+)$/);
            if (match && match[1]) {
              nextNumber = parseInt(match[1], 10) + 1;
            }
          }
          nextNumber += attempt;

          const sku = `${businessUnit.code}-${nextNumber.toString().padStart(3, '0')}`;

          // Create product with generated SKU
          const newProduct = await tx.product.create({
            data: {
              ...baseProductData,
              sku,
            },
          });

          // Event-layout ownership (cloning a super-master for this product)
          // is deferred to ownEventLayoutsAfterCreate() below — the product row
          // is not committed yet, so writing screen_layout.product_id here would
          // fail the foreign key. The product keeps the super-master layout id
          // (a valid FK) until the post-commit step remaps it to the clone.

          // Create images
          if (images && images.length > 0) {
            await tx.product_image.createMany({
              data: images.map((img: any, index) => ({
                productId: newProduct.id,
                imageUrl: typeof img === 'string' ? img : img.imageUrl,
                imageSetId: typeof img === 'string' ? null : (img.imageSetId ?? null),
                sortOrder: typeof img === 'string' ? index : (img.sortOrder ?? index),
                isPrimary: typeof img === 'string' ? index === 0 : (img.isPrimary ?? index === 0),
              })),
            });
          }

          // Create product-addon relations
          if (addons && addons.length > 0) {
            await tx.product_addon.createMany({
              data: addons.map(addon_id => ({
                product_id: newProduct.id,
                addon_id,
              })),
            });
          }

          if (product_type === 'EVENT') {
            await this.syncAddonScheduleStocks(
              tx,
              newProduct.id,
              addons || [],
              addon_schedule_stocks,
            );
            await this.syncEventAddonSort(
              tx,
              newProduct.id,
              addons || [],
              payload.event_addon_sorts,
            );
          }

          // Create product-attribute relations
          if (attributes && attributes.length > 0) {
            await tx.product_attribute_value.createMany({
              data: attributes.map(attribute_id => ({
                product_id: newProduct.id,
                attribute_id,
              })),
            });
          }

          // Create bundle items
          if (product_type === 'BUNDLE' && bundle_items && bundle_items.length > 0) {
            await tx.bundle.createMany({
              data: bundle_items.map(item => ({
                parent_product_id: newProduct.id,
                child_product_id: item.product_id!,
                quantity: item.quantity ?? 1,
              })),
            });
          }

          // Create product prices
          if (product_prices && product_prices.length > 0) {
            await tx.product_price.createMany({
              data: product_prices.map(pp => ({
                product_id: newProduct.id,
                sale_channel_id: pp.sale_channel_id,
                price_card_id: pp.price_card_id,
                is_active: pp.is_active,
              })),
            });
          }

          // Create distribution channels
          if (distribution_channel && distribution_channel.length > 0) {
            await tx.product_distribution_channel.createMany({
              data: distribution_channel.map(dc => ({
                product_id: newProduct.id,
                business_unit_id: dc.business_unit_id,
                location_id: dc.location_id ?? null,
                sub_location_id: dc.sub_location_id ?? null,
              })),
            });
          }

          // Create product time slots
          if (product_time_slots && product_time_slots.length > 0) {
            await tx.product_time_slot.createMany({
              data: product_time_slots.map(tsr => ({
                product_id: newProduct.id,
                time_slot_range_id: tsr,
              })),
            });
          }

          // Create course instructors (only for COURSE products)
          if (product_type === 'COURSE' && instructors && instructors.length > 0) {
            await tx.course_instructor.createMany({
              data: instructors.map(i => ({
                product_id: newProduct.id,
                instructor_id: i,
                is_active: true,
                is_deleted: false,
              })),
            });
          }

          // Create course modules (only for COURSE products)
          if (product_type === 'COURSE' && course_modules && course_modules.length > 0) {
            await (tx as any).course_module.createMany({
              data: course_modules.map(module => ({
                product_id: newProduct.id,
                title: module.title,
                description: module.description ?? null,
                content: module.content ?? null,
                module_number: module.module_number,
                learning_objectives: module.learning_objectives ?? [],
                resources: module.resources ?? [],
                sort_order: module.sort_order !== undefined ? module.sort_order : 0,
                is_active: module.is_active ?? true,
              })),
            });
          }

          // Create course sessions from sessions (only for COURSE products)
          // Comment out the line below if you need to disable this functionality
          if (product_type === 'COURSE' && payload.course_sessions) {
            await this.createCourseSessionsFromSessions(newProduct.id, payload.course_sessions, tx);
          }

          // Create course pricing (only for COURSE products)
          if (product_type === 'COURSE' && payload.course_pricing) {
            await this.upsertCoursePricing(newProduct.id, payload.course_pricing, tx);
          }

          // Create private session configs when private_sessions is true or product_type is PRIVATE_SESSION (use parent product as linked)
          const runPrivateSessions =
            (payload as any).private_sessions === true || product_type === 'PRIVATE_SESSION';
          if (
            runPrivateSessions &&
            payload.private_session_configs &&
            payload.private_session_configs.length > 0
          ) {
            await tx.private_session_config.createMany({
              data: payload.private_session_configs.map(psc => ({
                parent_product_id: newProduct.id,
                linked_product_id: psc.product_id ?? newProduct.id,
                price_card_id: psc.price_card_id,
                pricing_type: psc.pricing_type,
                min_duration: psc.min_duration ?? null,
                max_duration: psc.max_duration ?? null,
                min_enrollment: psc.min_enrollment,
                max_enrollment: psc.max_enrollment,
                is_active: psc.is_active !== undefined ? psc.is_active : true,
                is_deleted: false,
                instructor_id: psc.instructor_id ?? null,
                attribute_id: psc.attribute_id ?? null,
              })),
            });
          }

          if (product_type === 'CASH_CARD' && payload.cash_card_config) {
            await tx.cash_card_config.create({
              data: {
                product_id: newProduct.id,
                cash_card_id: payload.cash_card_config.cash_card_id ?? null,
                validity_days: payload.cash_card_config.validity_days ?? null,
                terms_and_conditions: payload.cash_card_config.terms_and_conditions ?? null,
                max_cards_per_transaction:
                  payload.cash_card_config.max_cards_per_transaction ?? null,
                is_active: true,
                is_deleted: false,
              },
            });
          }

          if (product_type === 'EVENT' && payload.event_configs !== undefined) {
            // deferLayoutOwnership: product not committed yet (see above).
            await this.syncEventConfigs(tx, newProduct.id, payload.event_configs, true);
          }

          if (product_type === 'EVENT' && payload.event_cast_and_crew !== undefined) {
            await this.syncEventCastAndCrew(tx, newProduct.id, payload.event_cast_and_crew);
          }
          if (product_type === 'EVENT' && payload.event_organisers !== undefined) {
            await this.syncEventOrganisers(
              tx,
              newProduct.id,
              payload.event_organisers,
              organization_id,
            );
          }
          if (product_type === 'EVENT' && payload.event_presenters !== undefined) {
            await this.syncEventPresenters(tx, newProduct.id, payload.event_presenters);
          }
          if (product_type === 'EVENT' && payload.event_timeline !== undefined) {
            await this.syncEventTimelines(tx, newProduct.id, payload.event_timeline);
          }
          if (product_type === 'EVENT' && payload.event_gallery !== undefined) {
            await this.syncEventGalleries(tx, newProduct.id, payload.event_gallery);
          }

          if (payload.product_translations !== undefined) {
            await this.syncProductTranslations(
              tx,
              newProduct.id,
              payload.product_translations,
              name || '',
            );
          }

          // Sync schedules from course sessions (only for COURSE products)
          // This should be called after course_sessions are created
          if (product_type === 'COURSE' && business_unit_id) {
            await this.syncSchedulesFromCourseSessions(newProduct.id, business_unit_id, tx);
          }

          return newProduct;
        });

        // Transaction succeeded, break out of retry loop
        break;
      } catch (e: any) {
        // Retry only on unique constraint violation (SKU conflict)
        if (e.code === 'P2002' && attempt < 2) {
          continue;
        }
        throw e;
      }
    }

    if (!product) {
      throw new Error('The product could not be created after retries');
    }

    // Now that the product is committed, clone any selected super-master layout
    // for this product and point the product / occurrences at the clone.
    if (product_type === 'EVENT') {
      await this.ownEventLayoutsAfterCreate(product.id, name || `Event ${product.id}`);
    }

    return await this.getProductById(product.id);
  }

  /**
   * Post-commit event-layout ownership. Clones each super-master referenced by
   * the product default layout or its seat-booking occurrences, then repoints
   * `product.default_layout_id` and `event_config.layout_id` at the clones.
   * Runs after the create transaction commits so `screen_layout.product_id`
   * has a valid product to reference (idempotent via `source_layout_id`).
   */
  private async ownEventLayoutsAfterCreate(
    productId: number,
    eventName: string,
  ): Promise<void> {
    const product = await prisma.product.findFirst({
      where: { id: productId, is_deleted: false },
      select: { default_layout_id: true },
    });
    const eventConfigs = await prisma.event_config.findMany({
      where: { product_id: productId, is_deleted: false },
      select: { id: true, layout_id: true, is_seat_booking_enabled: true },
    });

    const defaultLayoutId = product?.default_layout_id ?? null;
    const sourceIds = new Set<number>();
    if (defaultLayoutId != null && defaultLayoutId > 0) {
      sourceIds.add(defaultLayoutId);
    }
    for (const ec of eventConfigs) {
      if (ec.is_seat_booking_enabled && ec.layout_id != null && ec.layout_id > 0) {
        sourceIds.add(ec.layout_id);
      }
    }
    if (sourceIds.size === 0) return;

    const ownedMap = new Map<number, number>();
    let defaultScreenId: number | null = null;
    for (const sourceId of sourceIds) {
      if (ownedMap.has(sourceId)) continue;
      const owned = await this.ensureLayoutOwnedByEventProduct(
        productId,
        sourceId,
        eventName,
        defaultLayoutId,
      );
      ownedMap.set(sourceId, owned.layoutId);
      if (owned.duplicatedFrom != null) {
        ownedMap.set(owned.duplicatedFrom, owned.layoutId);
      }
      if (sourceId === defaultLayoutId && owned.screenId != null) {
        defaultScreenId = owned.screenId;
      }
    }

    if (defaultLayoutId != null) {
      const ownedDefault = ownedMap.get(defaultLayoutId);
      if (ownedDefault != null && ownedDefault !== defaultLayoutId) {
        await prisma.product.update({
          where: { id: productId },
          data: {
            default_layout_id: ownedDefault,
            ...(defaultScreenId != null ? { screen_id: defaultScreenId } : {}),
          },
        });
      }
    }

    for (const ec of eventConfigs) {
      if (ec.layout_id == null) continue;
      const owned = ownedMap.get(ec.layout_id);
      if (owned != null && owned !== ec.layout_id) {
        await prisma.event_config.update({
          where: { id: ec.id },
          data: { layout_id: owned },
        });
      }
    }
  }

  async updateProduct(organization_id: number, id: number, payload: UpdateProductPayload) {
    // console.log('Service updateProduct - Received payload:', {
    //   hasCourseSessions: payload.course_sessions !== undefined,
    //   courseSessionsType: typeof payload.course_sessions,
    //   isArray: Array.isArray(payload.course_sessions),
    //   courseSessionsValue: payload.course_sessions,
    //   productType: payload.product_type,
    //   payloadKeys: Object.keys(payload),
    // });

    const productId = id;
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        organization_id,
      },
    });

    if (!existingProduct) {
      throw new Error('Product was not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
      // Slug is set once at creation and is immutable on update.
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.shortDescription !== undefined) {
      updateData.short_description = payload.shortDescription ?? null;
    }
    // SKU is auto-generated and immutable - it cannot be updated
    // base_price_card is applied in the transaction via a dedicated update (nested
    // connect/disconnect) so Prisma 7 does not reject base_price_card_id on the
    // combined update payload.
    if (payload.is_tax_inclusive !== undefined) {
      updateData.is_tax_inclusive = payload.is_tax_inclusive;
    }
    if (payload.enable_courier !== undefined) {
      updateData.enable_courier = payload.enable_courier;
    }
    if (payload.product_type !== undefined) {
      updateData.product_type = payload.product_type;
    }
    if (payload.status !== undefined) {
      updateData.status = payload.status;
    }
    if (payload.business_unit_id !== undefined) {
      updateData.business_unit_id = payload.business_unit_id;
    }
    if (payload.location_id !== undefined) {
      updateData.location_id = payload.location_id;
    }
    if (payload.sub_location_id !== undefined) {
      updateData.sub_location_id = payload.sub_location_id;
    }
    if (payload.category_id !== undefined) {
      updateData.category_id = payload.category_id;
    }
    if ((payload as any).private_sessions !== undefined) {
      updateData.private_sessions = (payload as any).private_sessions;
    }

    // Handle COURSE-specific fields (only when product_type is COURSE or being changed to COURSE)
    const targetProductType = payload.product_type ?? existingProduct.product_type;
    if (targetProductType === 'COURSE') {
      if (payload.thumbnail_url !== undefined) {
        updateData.thumbnail_url = payload.thumbnail_url ?? null;
      }
      if (payload.min_age !== undefined) {
        updateData.min_age = payload.min_age ?? null;
      }
      if (payload.max_age !== undefined) {
        updateData.max_age = payload.max_age ?? null;
      }
      if (payload.skill_level !== undefined) {
        updateData.skill_level = payload.skill_level;
      }
      if (payload.prerequisites !== undefined) {
        updateData.prerequisites = payload.prerequisites ?? [];
      }
      if (payload.format !== undefined) {
        updateData.format = payload.format;
      }
      if (payload.learning_objectives !== undefined) {
        updateData.learning_objectives = payload.learning_objectives ?? [];
      }
      if (payload.materials_included !== undefined) {
        updateData.materials_included = payload.materials_included ?? [];
      }
      if (payload.materials_required !== undefined) {
        updateData.materials_required = payload.materials_required ?? [];
      }
      if (payload.is_featured !== undefined) {
        updateData.is_featured = payload.is_featured;
      }
      if (payload.accessibility_notes !== undefined) {
        updateData.accessibility_notes = payload.accessibility_notes ?? null;
      }
      // Course session fields
      if (payload.is_virtual !== undefined) {
        updateData.is_virtual = payload.is_virtual;
      }
      if (payload.meeting_link !== undefined) {
        updateData.meeting_link = payload.meeting_link ?? null;
      }
      if (payload.meeting_platform !== undefined) {
        updateData.meeting_platform = payload.meeting_platform ?? null;
      }
      if (payload.max_capacity !== undefined) {
        updateData.max_capacity = payload.max_capacity ?? null;
      }
      if (payload.instructor_notes !== undefined) {
        updateData.instructor_notes = payload.instructor_notes ?? null;
      }
      if (payload.participant_notes !== undefined) {
        updateData.participant_notes = payload.participant_notes ?? null;
      }
      if (payload.start_date !== undefined) {
        updateData.start_date = payload.start_date ? new Date(payload.start_date) : null;
      }
      if (payload.end_date !== undefined) {
        updateData.end_date = payload.end_date ? new Date(payload.end_date) : null;
      }
      if (payload.registration_start !== undefined) {
        updateData.registration_start = payload.registration_start
          ? new Date(payload.registration_start)
          : null;
      }
      if (payload.registration_end !== undefined) {
        updateData.registration_end = payload.registration_end
          ? new Date(payload.registration_end)
          : null;
      }
      if (payload.course_type !== undefined) {
        updateData.course_type = payload.course_type;
      }
      if (payload.total_days !== undefined) {
        updateData.total_days = payload.total_days;
      }
      if (payload.days_of_week !== undefined) {
        updateData.days_of_week = payload.days_of_week || [];
      }
    }

    if (targetProductType === 'EVENT') {
      if (payload.is_grouping !== undefined) {
        updateData.is_grouping = payload.is_grouping;
      }
      if (payload.event_series_id !== undefined) {
        updateData.event_series_id = payload.event_series_id;
      }
      if (payload.event_default_duration !== undefined) {
        updateData.event_default_duration = payload.event_default_duration;
      }
      if (payload.event_terms_and_conditions !== undefined) {
        updateData.event_terms_and_conditions = payload.event_terms_and_conditions;
      }
      if (payload.event_dress_code_description !== undefined) {
        updateData.event_dress_code_description = payload.event_dress_code_description;
      }
      if (payload.event_dress_code_image_url !== undefined) {
        updateData.event_dress_code_image_url = payload.event_dress_code_image_url;
      }
      if (payload.event_timeline_heading !== undefined) {
        updateData.event_timeline_heading = payload.event_timeline_heading;
      }
      if (payload.event_timeline_subheading !== undefined) {
        updateData.event_timeline_subheading = payload.event_timeline_subheading;
      }
      if (payload.event_timeline_programme !== undefined) {
        updateData.event_timeline_programme = payload.event_timeline_programme;
      }
      if (payload.event_cast_and_crew_description !== undefined) {
        updateData.event_cast_and_crew_description = payload.event_cast_and_crew_description;
      }
      if (payload.event_thumbnail_url !== undefined) {
        updateData.event_thumbnail_url = payload.event_thumbnail_url;
      }
      if (payload.event_media_url !== undefined) {
        updateData.event_media_url = payload.event_media_url;
      }
      if (payload.event_tags !== undefined) {
        updateData.event_tags = payload.event_tags;
      }
      if (payload.event_seo_title !== undefined) {
        updateData.event_seo_title = payload.event_seo_title;
      }
      if (payload.event_seo_description !== undefined) {
        updateData.event_seo_description = payload.event_seo_description;
      }
      if (payload.event_seo_keywords !== undefined) {
        updateData.event_seo_keywords = payload.event_seo_keywords;
      }
      if (payload.event_seo_image_url !== undefined) {
        updateData.event_seo_image_url = payload.event_seo_image_url;
      }
      if (payload.event_seo_image_alt_text !== undefined) {
        updateData.event_seo_image_alt_text = payload.event_seo_image_alt_text;
      }
      if (payload.event_season_id !== undefined) {
        updateData.event_season_id = payload.event_season_id;
      }
      if (payload.forecast_capacity !== undefined) {
        updateData.forecast_capacity = payload.forecast_capacity ?? 0;
      }
      if (payload.breakeven_capacity !== undefined) {
        updateData.breakeven_capacity = payload.breakeven_capacity ?? 0;
      }
      if (payload.forecast_amount !== undefined) {
        updateData.forecast_amount = payload.forecast_amount ?? 0;
      }
      if (payload.breakeven_amount !== undefined) {
        updateData.breakeven_amount = payload.breakeven_amount ?? 0;
      }
    }

    if (existingProduct.product_type === 'EVENT' && targetProductType !== 'EVENT') {
      updateData.is_grouping = false;
      updateData.event_series_id = null;
      updateData.event_default_duration = null;
      updateData.event_terms_and_conditions = null;
      updateData.event_dress_code_description = null;
      updateData.event_dress_code_image_url = null;
      updateData.event_timeline_heading = null;
      updateData.event_timeline_subheading = null;
      updateData.event_timeline_programme = null;
      updateData.event_cast_and_crew_description = null;
      updateData.event_thumbnail_url = null;
      updateData.event_media_url = null;
      updateData.event_tags = null;
      updateData.event_seo_title = null;
      updateData.event_seo_description = null;
      updateData.event_seo_keywords = [];
      updateData.event_seo_image_url = null;
      updateData.event_seo_image_alt_text = null;
      updateData.screen_id = null;
      updateData.forecast_capacity = 0;
      updateData.breakeven_capacity = 0;
      updateData.forecast_amount = 0;
      updateData.breakeven_amount = 0;
    }

    let eventLayoutDuplicatedFrom: number | null = null;
    let eventLayoutDuplicatedTo: number | null = null;
    let eventLayoutDuplicatedScreenId: number | null = null;

    if (targetProductType === 'EVENT') {
      const finalBusinessUnitId =
        updateData.business_unit_id !== undefined
          ? updateData.business_unit_id
          : existingProduct.business_unit_id;
      const finalEventSeriesId =
        updateData.event_series_id !== undefined
          ? updateData.event_series_id
          : existingProduct.event_series_id;
      if (finalEventSeriesId != null && finalBusinessUnitId == null) {
        throw new Error('A business unit is required when an event series is linked');
      }
      if (finalEventSeriesId != null && finalBusinessUnitId != null) {
        const series = await prisma.event_series.findFirst({
          where: {
            id: finalEventSeriesId,
            is_deleted: false,
            business_unit_id: finalBusinessUnitId,
          },
        });
        if (!series) {
          throw new Error('Event series was not found for this business unit');
        }
      }


      if (payload.screen_id !== undefined) {
        if (payload.screen_id == null) {
          updateData.screen_id = null;
          updateData.default_layout_id = null;
        } else if (finalBusinessUnitId == null) {
          throw new Error('A business unit is required when assigning a default screen');
        } else {
          const scr = await prisma.screen.findFirst({
            where: {
              id: payload.screen_id,
              is_deleted: false,
              business_unit_id: finalBusinessUnitId,
            },
          });
          if (!scr) {
            throw new Error('Default screen was not found for this business unit');
          }
          updateData.screen_id = payload.screen_id;
        }
      }

      if (payload.default_layout_id !== undefined) {
        const screenForLayout =
          payload.screen_id !== undefined
            ? payload.screen_id
            : existingProduct.screen_id;
        const resolvedDefaultLayoutId = await this.resolveDefaultLayoutIdForEvent(
          finalBusinessUnitId,
          screenForLayout,
          payload.default_layout_id,
        );
        if (
          resolvedDefaultLayoutId !== existingProduct.default_layout_id &&
          existingProduct.default_layout_id != null
        ) {
          const oldLayoutBooked = await layoutHasBookingsOnProduct(
            prisma,
            productId,
            existingProduct.default_layout_id,
            existingProduct.default_layout_id,
          );
          if (oldLayoutBooked) {
            throw new Error(
              'Cannot change seat layout while bookings exist for this event',
            );
          }
        }
        updateData.default_layout_id = resolvedDefaultLayoutId;
      }

      const eventName =
        (payload.name ?? existingProduct.name) || `Event ${productId}`;
      const tentativeDefaultLayoutId =
        updateData.default_layout_id !== undefined
          ? updateData.default_layout_id
          : existingProduct.default_layout_id;
      const existingConfigsForLayout =
        payload.event_configs === undefined
          ? await prisma.event_config.findMany({
              where: { product_id: productId, is_deleted: false },
              select: { layout_id: true, is_seat_booking_enabled: true },
            })
          : [];

      const ensuredLayouts = await this.ensureEventLayoutsOwnedOnSave(
        productId,
        eventName,
        {
          defaultLayoutId: tentativeDefaultLayoutId,
          eventConfigs: payload.event_configs,
          existingEventConfigs: existingConfigsForLayout,
        },
      );

      if (
        ensuredLayouts.defaultLayoutId != null &&
        ensuredLayouts.defaultLayoutId !== tentativeDefaultLayoutId
      ) {
        updateData.default_layout_id = ensuredLayouts.defaultLayoutId;
      } else if (
        ensuredLayouts.defaultLayoutId != null &&
        updateData.default_layout_id === undefined &&
        ensuredLayouts.defaultLayoutId !== existingProduct.default_layout_id
      ) {
        updateData.default_layout_id = ensuredLayouts.defaultLayoutId;
      }

      if (ensuredLayouts.screenId != null) {
        updateData.screen_id = ensuredLayouts.screenId;
      }
      if (ensuredLayouts.eventConfigs) {
        payload.event_configs = ensuredLayouts.eventConfigs;
      }
      if (ensuredLayouts.primaryDuplicatedFrom != null) {
        eventLayoutDuplicatedFrom = ensuredLayouts.primaryDuplicatedFrom;
        eventLayoutDuplicatedTo = ensuredLayouts.primaryDuplicatedTo;
        eventLayoutDuplicatedScreenId = ensuredLayouts.screenId;
      }
    }

    const nextStatus = payload.status !== undefined ? payload.status : existingProduct.status;
    const publishValidationProductPrices =
      payload.product_prices !== undefined
        ? payload.product_prices.map(price => ({
            sale_channel_id: price.sale_channel_id,
            price_card_id:
              price.price_card_id ??
              (payload.base_price_card_id !== undefined
                ? payload.base_price_card_id
                : existingProduct.base_price_card_id),
            is_active: price.is_active ?? true,
          }))
        : await prisma.product_price.findMany({
            where: { product_id: productId },
            select: {
              sale_channel_id: true,
              price_card_id: true,
              is_active: true,
            },
          });
    this.assertPublishRequirements({
      status: nextStatus,
      product_type: targetProductType,
      base_price_card_id:
        payload.base_price_card_id !== undefined
          ? payload.base_price_card_id
          : existingProduct.base_price_card_id,
      category_id:
        payload.category_id !== undefined ? payload.category_id : existingProduct.category_id,
      event_thumbnail_url:
        targetProductType === 'EVENT'
          ? payload.event_thumbnail_url !== undefined
            ? payload.event_thumbnail_url
            : existingProduct.event_thumbnail_url
          : null,
      product_prices: publishValidationProductPrices,
    });

    if (nextStatus !== 'DRAFT') {
      updateData.draft_password = null;
    } else if ((payload as any).draft_password !== undefined) {
      const raw = (payload as any).draft_password;
      if (raw === null) {
        updateData.draft_password = null;
      } else if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (trimmed === '****') {
          // leave existing hash unchanged
        } else if (trimmed === '') {
          updateData.draft_password = null;
        } else {
          if (trimmed.length > 128) {
            throw new Error('Draft password must not exceed 128 characters');
          }
          updateData.draft_password = await bcrypt.hash(trimmed, config.BCRYPT_ROUNDS);
        }
      }
    }

    if ((payload as any).draft_password !== undefined) {
      const raw = (payload as any).draft_password;
      if (typeof raw === 'string') {
        const t = raw.trim();
        if (t !== '' && t !== '****' && nextStatus !== 'DRAFT') {
          throw new Error('A draft password can only be set when the product status is Draft');
        }
      }
    }

    // Update product basic fields
    const updatedProduct = await prisma.$transaction(async tx => {
      const prismaUpdateData = this.buildProductPrismaUpdateData(
        updateData as Record<string, unknown>,
      );
      if (Object.keys(prismaUpdateData).length > 0) {
        await tx.product.update({
          where: { id: productId },
          data: prismaUpdateData,
        });
      }

      if (payload.base_price_card_id !== undefined) {
        await tx.product.update({
          where: { id: productId },
          data: {
            base_price_card:
              payload.base_price_card_id === null
                ? { disconnect: true }
                : { connect: { id: payload.base_price_card_id } },
          },
        });
      }

      // Update images
      if (payload.images !== undefined) {
        await tx.product_image.deleteMany({
          where: { productId: productId },
        });

        if (payload.images.length > 0) {
          await tx.product_image.createMany({
            data: payload.images.map((img: any, index) => ({
              productId: productId,
              imageUrl: typeof img === 'string' ? img : img.imageUrl,
              imageSetId: typeof img === 'string' ? null : (img.imageSetId ?? null),
              isPrimary: typeof img === 'string' ? index === 0 : (img.isPrimary ?? index === 0),
              sortOrder: typeof img === 'string' ? index : (img.sortOrder ?? index),
            })),
          });
        }
      }

      // Update addons
      if (payload.addons !== undefined) {
        await tx.product_addon.deleteMany({
          where: { product_id: productId },
        });

        if (payload.addons.length > 0) {
          await tx.product_addon.createMany({
            data: payload.addons.map(addon_id => ({
              product_id: productId,
              addon_id,
            })),
          });
        }

        if (targetProductType === 'EVENT') {
          await this.syncAddonScheduleStocks(
            tx,
            productId,
            payload.addons,
            payload.addon_schedule_stocks,
          );
          await this.syncEventAddonSort(
            tx,
            productId,
            payload.addons,
            payload.event_addon_sorts,
          );
        }
      }

      if (
        targetProductType === 'EVENT' &&
        payload.event_addon_sorts !== undefined &&
        payload.addons === undefined
      ) {
        const selectedAddonIds = await tx.product_addon.findMany({
          where: { product_id: productId },
          select: { addon_id: true },
        });
        await this.syncEventAddonSort(
          tx,
          productId,
          selectedAddonIds.map((row: { addon_id: number }) => row.addon_id),
          payload.event_addon_sorts,
        );
      }

      if (
        targetProductType === 'EVENT' &&
        payload.addon_schedule_stocks !== undefined &&
        payload.addons === undefined
      ) {
        const selectedAddonIds = await tx.product_addon.findMany({
          where: { product_id: productId },
          select: { addon_id: true },
        });
        await this.syncAddonScheduleStocks(
          tx,
          productId,
          selectedAddonIds.map((row: { addon_id: number }) => row.addon_id),
          payload.addon_schedule_stocks,
        );
      }

      // Update attributes
      if (payload.attributes !== undefined) {
        await tx.product_attribute_value.deleteMany({
          where: { product_id: productId },
        });

        if (payload.attributes.length > 0) {
          await tx.product_attribute_value.createMany({
            data: payload.attributes.map(attribute_id => ({
              product_id: productId,
              attribute_id,
            })),
          });
        }
      }

      // Update bundle items
      if (payload.bundle_items !== undefined) {
        await tx.bundle.deleteMany({
          where: { parent_product_id: productId },
        });

        // console.log('payload.bundle_items', payload.bundle_items);

        if (payload.bundle_items.length > 0) {
          // console.log('payload.bundle_items1', payload.bundle_items);
          await tx.bundle.createMany({
            data: payload.bundle_items.map(item => ({
              parent_product_id: productId,
              child_product_id: item.product_id!,
              quantity: item.quantity ?? 0,
            })),
          });
        }
      }

      // Update product prices
      if (payload.product_prices !== undefined) {
        await tx.product_price.deleteMany({
          where: { product_id: productId },
        });

        if (payload.product_prices.length > 0) {
          await tx.product_price.createMany({
            data: payload.product_prices.map(pp => ({
              product_id: productId,
              // channel: pp.channel,
              sale_channel_id: pp.sale_channel_id,
              price_card_id: pp.price_card_id,
              is_active: pp.is_active,
            })),
          });
        }
      }

      // Update distribution channels
      if (payload.distribution_channel !== undefined) {
        await tx.product_distribution_channel.deleteMany({
          where: { product_id: productId },
        });

        if (payload.distribution_channel.length > 0) {
          await tx.product_distribution_channel.createMany({
            data: payload.distribution_channel.map(dc => ({
              product_id: productId,
              business_unit_id: dc.business_unit_id,
              location_id: dc.location_id ?? null,
              sub_location_id: dc.sub_location_id ?? null,
            })),
          });
        }
      }

      // Update product time slots
      if (payload.product_time_slots !== undefined) {
        await tx.product_time_slot.updateMany({
          where: { product_id: productId },
          data: {
            is_deleted: true,
          },
        });

        if (payload.product_time_slots.length > 0) {
          for (const tsr of payload.product_time_slots) {
            await tx.product_time_slot.upsert({
              where: {
                unique_product_time_slot: {
                  product_id: productId,
                  time_slot_range_id: tsr,
                  is_deleted: true,
                },
              },
              update: {
                is_deleted: false,
                is_active: true,
              },
              create: {
                product_id: productId,
                time_slot_range_id: tsr,
                is_deleted: false,
                is_active: true,
              },
            });
          }
        }
      }

      // Update course instructors (only for COURSE products)
      if (targetProductType === 'COURSE' && payload.instructors !== undefined) {
        // Soft delete all existing course instructors for this product
        await tx.course_instructor.updateMany({
          where: { product_id: productId },
          data: { is_deleted: true },
        });

        // Create or restore course instructors
        if (payload.instructors.length > 0) {
          for (const i of payload.instructors) {
            // Check if record exists (even if deleted)
            const existing = await tx.course_instructor.findFirst({
              where: {
                product_id: productId,
                instructor_id: i,
              },
            });

            if (existing) {
              // Restore and update existing record
              await tx.course_instructor.update({
                where: { id: existing.id },
                data: {
                  is_deleted: false,
                  is_active: true,
                },
              });
            } else {
              // Create new record
              await tx.course_instructor.create({
                data: {
                  product_id: productId,
                  instructor_id: i,
                  is_active: true,
                  is_deleted: false,
                },
              });
            }
          }
        }
      }

      // When course_type is changed, mark course_schedule as is_deleted for all entries where status is not BOOKED
      // if (targetProductType === 'COURSE' && payload.course_type !== undefined) {
      //   await tx.course_schedule.updateMany({
      //     where: {
      //       course_id: productId,
      //       schedule_Status: { not: schedule_Status.BOOKED },
      //     },
      //     data: { is_deleted: true },
      //   });
      // }

      // Create/refresh course_schedule entries for COURSE + FIXED (all combinations: time_slots × instructors × dates; skip if outside instructor shift)
      // if (targetProductType === 'COURSE') {
      //   const productTimeSlots = payload.product_time_slots;
      //   const productInstructors = payload.instructors;

      //   if (
      //     payload.course_type === 'FIXED' &&
      //     payload.business_unit_id &&
      //     payload.start_date &&
      //     payload.end_date &&
      //     productTimeSlots?.length &&
      //     productTimeSlots.length > 0 &&
      //     productInstructors?.length &&
      //     productInstructors?.length > 0
      //   ) {
      //     const [timeSlots, instructorUsers] = await Promise.all([
      //       tx.time_slot_range.findMany({
      //         where: { id: { in: productTimeSlots }, is_deleted: false },
      //         select: { id: true, start_time: true, end_time: true },
      //       }),
      //       tx.users.findMany({
      //         where: { id: { in: productInstructors }, is_deleted: false },
      //         select: { id: true, shift_start_time: true, shift_end_time: true },
      //       }),
      //     ]);
      //     const slotMap = new Map(timeSlots.map(s => [s.id, s]));
      //     const instructorMap = new Map(instructorUsers.map(u => [u.id, u]));

      //     // Mark existing course_schedule for this product as deleted
      //     await tx.course_schedule.updateMany({
      //       where: { course_id: productId },
      //       data: { is_deleted: true },
      //     });

      //     const start = new Date(payload.start_date);
      //     const end = new Date(payload.end_date);
      //     const allDates = getDatesBetween(start, end);
      //     const daysOfWeek = payload.days_of_week;
      //     const dates =
      //       daysOfWeek && daysOfWeek.length > 0
      //         ? allDates.filter((d) =>
      //             daysOfWeek.includes(moment(d).format('ddd').toUpperCase())
      //           )
      //         : allDates;

      //     const scheduleData: Array<{
      //       business_unit_id: number;
      //       instructor_id: number;
      //       time_slot_id: number;
      //       date: Date;
      //       schedule_type: typeof schedule_type.COURSE;
      //       schedule_Status: typeof schedule_Status.SCHEDULED;
      //       course_id: number;
      //       group_identifier_key: string;
      //       is_active: boolean;
      //       is_deleted: boolean;
      //     }> = [];
      //     for (const timeSlotId of productTimeSlots) {
      //       const slot = slotMap.get(timeSlotId);
      //       if (!slot) continue;
      //       for (const instructorId of productInstructors) {
      //         const instructor = instructorMap.get(instructorId);
      //         if (!instructor) continue;
      //         if (isTimeSlotOutsideShift(slot.start_time, slot.end_time, instructor.shift_start_time, instructor.shift_end_time)) {
      //           continue;
      //         }
      //         const groupKey = crypto.randomUUID();
      //         for (const date of dates) {
      //           scheduleData.push({
      //             business_unit_id: payload.business_unit_id,
      //             instructor_id: instructorId,
      //             time_slot_id: timeSlotId,
      //             date,
      //             schedule_type: schedule_type.COURSE,
      //             schedule_Status: schedule_Status.SCHEDULED,
      //             course_id: productId,
      //             group_identifier_key: groupKey,
      //             is_active: true,
      //             is_deleted: false,
      //           });
      //         }
      //       }
      //     }
      //     if (scheduleData.length > 0) {
      //       await tx.course_schedule.createMany({
      //         data: scheduleData,
      //       });
      //     }
      //   }
      // }

      // Handle course modules (only for COURSE products)
      if (targetProductType === 'COURSE' && payload.course_modules !== undefined) {
        // Get existing module IDs
        const existingModuleIds = (
          await (tx as any).course_module.findMany({
            where: { product_id: productId, is_deleted: false },
            select: { id: true },
          })
        ).map((m: any) => m.id);

        const providedModuleIds = payload.course_modules.filter(m => m.id).map(m => m.id!);
        const idsToDelete = existingModuleIds.filter(
          (id: number) => !providedModuleIds.includes(id),
        );

        // Soft delete modules not in the provided array
        if (idsToDelete.length > 0) {
          await (tx as any).course_module.updateMany({
            where: { id: { in: idsToDelete }, product_id: productId },
            data: { is_deleted: true },
          });
        }

        // Upsert provided modules
        for (const module of payload.course_modules) {
          if (module.id) {
            // Update existing module
            const updateModuleData: any = {};
            if (module.title !== undefined) updateModuleData.title = module.title;
            if (module.description !== undefined) updateModuleData.description = module.description;
            if (module.content !== undefined) updateModuleData.content = module.content;
            if (module.module_number !== undefined)
              updateModuleData.module_number = module.module_number;
            if (module.learning_objectives !== undefined)
              updateModuleData.learning_objectives = module.learning_objectives;
            if (module.resources !== undefined) updateModuleData.resources = module.resources;
            if (module.sort_order !== undefined) updateModuleData.sort_order = module.sort_order;
            if (module.is_active !== undefined) updateModuleData.is_active = module.is_active;

            if (Object.keys(updateModuleData).length > 0) {
              await (tx as any).course_module.update({
                where: { id: module.id },
                data: updateModuleData,
              });
            }
          } else {
            // Create new module
            await (tx as any).course_module.create({
              data: {
                product_id: productId,
                title: module.title,
                description: module.description ?? null,
                content: module.content ?? null,
                module_number: module.module_number,
                learning_objectives: module.learning_objectives ?? [],
                resources: module.resources ?? [],
                sort_order: module.sort_order !== undefined ? module.sort_order : 0,
                is_active: module.is_active ?? true,
              },
            });
          }
        }
      }

      // Create/update course sessions from sessions (only for COURSE products)
      // Comment out the line below if you need to disable this functionality
      console.log('Checking course_sessions update:', {
        targetProductType,
        hasCourseSessions: payload.course_sessions !== undefined,
        courseSessionsValue: payload.course_sessions,
        courseSessionsType: typeof payload.course_sessions,
        isArray: Array.isArray(payload.course_sessions),
      });

      if (targetProductType === 'COURSE' && payload.course_sessions !== undefined) {
        console.log('Calling createCourseSessionsFromSessions for update');
        await this.createCourseSessionsFromSessions(productId, payload.course_sessions, tx);
      } else {
        console.log('Skipping createCourseSessionsFromSessions:', {
          targetProductType,
          courseSessionsUndefined: payload.course_sessions === undefined,
        });
      }

      // Update course pricing (only for COURSE products)
      if (targetProductType === 'COURSE' && payload.course_pricing !== undefined) {
        console.log('Calling upsertCoursePricing for update');
        await this.upsertCoursePricing(productId, payload.course_pricing, tx);
      } else {
        console.log('Skipping upsertCoursePricing:', {
          targetProductType,
          coursePricingUndefined: payload.course_pricing === undefined,
        });
      }

      // Update private session configs when private_sessions is true or product_type is PRIVATE_SESSION
      const runPrivateSessions =
        (payload as any).private_sessions === true || targetProductType === 'PRIVATE_SESSION';
      if (runPrivateSessions && payload.private_session_configs !== undefined) {
        // Get existing private_session_configs IDs from the payload
        const existingIds = payload.private_session_configs
          .map(psc => psc.id)
          .filter(id => id !== undefined && id !== null && id > 0);

        // Get all current configs for the product that are not deleted
        const existingRecords = await tx.private_session_config.findMany({
          where: {
            parent_product_id: productId,
            is_deleted: false,
          },
          select: { id: true },
        });

        // Mark configs not in the payload as deleted
        if (existingIds.length > 0) {
          const idsToDelete = existingRecords
            .map((r: any) => r.id)
            .filter((id: number) => !existingIds.includes(id));

          if (idsToDelete.length > 0) {
            await tx.private_session_config.updateMany({
              where: {
                parent_product_id: productId,
                id: { in: idsToDelete },
                is_deleted: false,
              },
              data: { is_deleted: true },
            });
          }
        } else if (existingRecords.length > 0) {
          // If no existing IDs in payload but there are existing records, mark all as deleted
          await tx.private_session_config.updateMany({
            where: {
              parent_product_id: productId,
              is_deleted: false,
            },
            data: { is_deleted: true },
          });
        }

        // Upsert provided configs
        for (const psc of payload.private_session_configs) {
          if (psc.id) {
            // Update existing config
            await tx.private_session_config.update({
              where: { id: psc.id },
              data: {
                linked_product_id: psc.product_id ?? productId,
                price_card_id: psc.price_card_id,
                pricing_type: psc.pricing_type,
                min_duration: psc.min_duration ?? null,
                max_duration: psc.max_duration ?? null,
                min_enrollment: psc.min_enrollment,
                max_enrollment: psc.max_enrollment,
                is_active: psc.is_active !== undefined ? psc.is_active : true,
                is_deleted: false,
                instructor_id: psc.instructor_id ?? null,
                attribute_id: psc.attribute_id ?? null,
              },
            });
          } else {
            // Create new config (use parent product as linked when product_id not provided)
            await tx.private_session_config.create({
              data: {
                parent_product_id: productId,
                linked_product_id: psc.product_id ?? productId,
                price_card_id: psc.price_card_id,
                pricing_type: psc.pricing_type,
                min_duration: psc.min_duration ?? null,
                max_duration: psc.max_duration ?? null,
                min_enrollment: psc.min_enrollment,
                max_enrollment: psc.max_enrollment,
                is_active: psc.is_active !== undefined ? psc.is_active : true,
                is_deleted: false,
                instructor_id: psc.instructor_id ?? null,
                attribute_id: psc.attribute_id ?? null,
              },
            });
          }
        }
      }

      if (targetProductType === 'CASH_CARD' && payload.cash_card_config !== undefined) {
        if (payload.cash_card_config === null) {
          await tx.cash_card_config.updateMany({
            where: { product_id: productId, is_deleted: false },
            data: { is_deleted: true },
          });
        } else {
          const existingCashCardConfig = await tx.cash_card_config.findFirst({
            where: { product_id: productId },
            select: { id: true },
          });
          if (existingCashCardConfig) {
            await tx.cash_card_config.update({
              where: { id: existingCashCardConfig.id },
              data: {
                cash_card_id: payload.cash_card_config.cash_card_id ?? null,
                validity_days: payload.cash_card_config.validity_days ?? null,
                terms_and_conditions: payload.cash_card_config.terms_and_conditions ?? null,
                max_cards_per_transaction:
                  payload.cash_card_config.max_cards_per_transaction ?? null,
                is_deleted: false,
                is_active: true,
              },
            });
          } else {
            await tx.cash_card_config.create({
              data: {
                product_id: productId,
                cash_card_id: payload.cash_card_config.cash_card_id ?? null,
                validity_days: payload.cash_card_config.validity_days ?? null,
                terms_and_conditions: payload.cash_card_config.terms_and_conditions ?? null,
                max_cards_per_transaction:
                  payload.cash_card_config.max_cards_per_transaction ?? null,
                is_active: true,
                is_deleted: false,
              },
            });
          }
        }
      }

      if (existingProduct.product_type === 'CASH_CARD' && targetProductType !== 'CASH_CARD') {
        await tx.cash_card_config.updateMany({
          where: { product_id: productId, is_deleted: false },
          data: { is_deleted: true },
        });
      }

      if (existingProduct.product_type === 'EVENT' && targetProductType !== 'EVENT') {
        const eventSchedules = await tx.event_config.findMany({
          where: { product_id: productId, is_deleted: false },
          select: { schedule_id: true },
        });
        const scheduleIdsFromEvents = eventSchedules
          .map((c: { schedule_id: number | null }) => c.schedule_id)
          .filter((id): id is number => id != null && id > 0);
        if (scheduleIdsFromEvents.length > 0) {
          await tx.schedule.updateMany({
            where: { id: { in: scheduleIdsFromEvents } },
            data: { is_active: false, is_deleted: true },
          });
          await tx.det_event.updateMany({
            where: { schedule_id: { in: scheduleIdsFromEvents } },
            data: { is_active: false, is_deleted: true },
          });
        }
        await tx.event_config.updateMany({
          where: { product_id: productId, is_deleted: false },
          data: { is_active: false, is_deleted: true },
        });
        await tx.event_cast_and_crew.updateMany({
          where: { product_id: productId, is_deleted: false },
          data: { is_deleted: true },
        });
        await tx.event_timeline.updateMany({
          where: { product_id: productId, is_deleted: false },
          data: { is_deleted: true },
        });
        await tx.event_gallery.updateMany({
          where: { product_id: productId, is_deleted: false },
          data: { is_deleted: true },
        });
        await tx.event_organiser.updateMany({
          where: { product_id: productId, is_deleted: false },
          data: { is_deleted: true },
        });
      }

      if (
        eventLayoutDuplicatedFrom != null &&
        eventLayoutDuplicatedTo != null
      ) {
        await tx.event_config.updateMany({
          where: {
            product_id: productId,
            is_deleted: false,
            OR: [
              { layout_id: eventLayoutDuplicatedFrom },
              { layout_id: null },
            ],
          },
          data: {
            layout_id: eventLayoutDuplicatedTo,
            ...(eventLayoutDuplicatedScreenId != null
              ? { screen_id: eventLayoutDuplicatedScreenId }
              : {}),
          },
        });
      }

      if (targetProductType === 'EVENT' && payload.event_configs !== undefined) {
        await this.syncEventConfigs(tx, productId, payload.event_configs);
      }

      if (targetProductType === 'EVENT' && payload.event_cast_and_crew !== undefined) {
        await this.syncEventCastAndCrew(tx, productId, payload.event_cast_and_crew);
      }
      if (targetProductType === 'EVENT' && payload.event_organisers !== undefined) {
        await this.syncEventOrganisers(
          tx,
          productId,
          payload.event_organisers,
          existingProduct.organization_id,
        );
      }
      if (targetProductType === 'EVENT' && payload.event_presenters !== undefined) {
        await this.syncEventPresenters(tx, productId, payload.event_presenters);
      }
      if (targetProductType === 'EVENT' && payload.event_timeline !== undefined) {
        await this.syncEventTimelines(tx, productId, payload.event_timeline);
      }
      if (targetProductType === 'EVENT' && payload.event_gallery !== undefined) {
        await this.syncEventGalleries(tx, productId, payload.event_gallery);
      }

      if (payload.product_translations !== undefined) {
        await this.syncProductTranslations(
          tx,
          productId,
          payload.product_translations,
          (payload.name ?? existingProduct.name) || '',
        );
      }

      // Sync schedules from course sessions (only for COURSE products)
      // This should be called after course_sessions are created/updated
      if (targetProductType === 'COURSE') {
        const businessUnitId = payload.business_unit_id ?? existingProduct.business_unit_id;
        if (
          businessUnitId &&
          (payload.course_sessions !== undefined ||
            payload.product_prices !== undefined ||
            payload.product_time_slots !== undefined)
        ) {
          await this.syncSchedulesFromCourseSessions(productId, businessUnitId, tx);
        }
      }

      return await tx.product.findFirst({
        where: { id: productId },
      });
    });

    return await this.getProductById(updatedProduct!.id);
  }

  async deleteProduct(organization_id: number, id: number) {
    const productId = id;
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        organization_id,
      },
    });

    if (!existingProduct) {
      throw new Error('Product was not found');
    }

    // Check if product is used in bundles
    const bundleCount = await prisma.bundle.count({
      where: {
        child_product_id: productId,
      },
    });

    if (bundleCount > 0) {
      throw new Error('This product cannot be deleted because it is used in bundles');
    }

    const deletedProduct = await prisma.product.update({
      where: { id: productId },
      data: {
        is_deleted: true,
        status: 'ARCHIVED',
      },
    });

    return {
      ...deletedProduct,
      base_price_card_id: deletedProduct.base_price_card_id,
    };
  }

  async deleteProductBulk(ids: number[], organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }
    if (!ids.length) {
      return { count: 0, deletedIds: [] };
    }

    const existing = await prisma.product.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
        organization_id,
      },
      select: { id: true },
    });

    // const existingIds = existing.map((p) => p.id);
    const deletedIds: number[] = [];
    let count = 0;

    for (const row of existing) {
      const bundleCount = await prisma.bundle.count({
        where: { child_product_id: row.id },
      });
      if (bundleCount > 0) {
        continue;
      }
      await prisma.product.update({
        where: { id: row.id },
        data: { is_deleted: true, status: 'ARCHIVED' },
      });
      deletedIds.push(row.id);
      count += 1;
    }

    return { count, deletedIds };
  }

  async syncDetPerformanceData(
    organization_id: number,
    productId: number,
    performanceCodeInput?: string,
  ): Promise<DetPerformanceSyncResponse> {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        organization_id,
        is_deleted: false,
      },
      select: {
        id: true,
        product_type: true,
        business_unit_id: true,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }
    if (product.product_type !== 'EVENT') {
      throw new Error('DET sync is only supported for EVENT products');
    }
    if (!product.business_unit_id) {
      throw new Error('Product must have a business unit to sync DET pricing');
    }

    const performanceCode = String(performanceCodeInput ?? '').trim();
    if (!performanceCode) {
      throw new Error('DET performance code is required to sync');
    }

    await detService.getAccessToken(false, organization_id);
    const performanceMap = await detService.getPerformanceMap(performanceCode, organization_id);

    const map = performanceMap as Record<string, unknown>;
    const getStr = (key: string) => {
      const value = map[key];
      return typeof value === 'string' ? value : '';
    };
    const getDate = (key: string): Date => {
      const value = map[key];
      if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`DET response missing required date field: ${key}`);
      }
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) {
        throw new Error(`DET response has invalid date field: ${key}`);
      }
      return parsed;
    };
    const getNum = (input: unknown, fallback = 0): number => {
      if (typeof input === 'number' && Number.isFinite(input)) return input;
      if (typeof input === 'string' && input.trim() !== '') {
        const parsed = Number(input);
        if (Number.isFinite(parsed)) return parsed;
      }
      return fallback;
    };

    const priceCategories = Array.isArray(map['priceCategories'])
      ? (map['priceCategories'] as Array<Record<string, unknown>>)
      : [];
    const sections = Array.isArray(map['sections'])
      ? (map['sections'] as Array<Record<string, unknown>>)
      : [];
    const priceTypes = Array.isArray(map['priceTypes'])
      ? (map['priceTypes'] as Array<Record<string, unknown>>)
      : [];
    const ticketPrices = Array.isArray(map['ticketPrices'])
      ? (map['ticketPrices'] as Array<Record<string, unknown>>)
      : [];

    const detEventName = getStr('name');
    if (!detEventName) {
      throw new Error('DET response missing required field: name');
    }
    try {
      const detEvent = await prisma.$transaction(async tx => {
        const detTx = tx as any;
        const existingDetEvent = await detTx.det_event.findFirst({
          where: {
            product_id: product.id,
            performance_code: performanceCode,
            is_deleted: false,
          },
        });

        const detEventData = {
          product_id: product.id,
          performance_code: performanceCode,
          name: detEventName,
          start_date: getDate('startDate'),
          end_date: getDate('endDate'),
          web_sale_start_date: getDate('webSaleStartDate'),
          web_sale_end_date: getDate('webSaleEndDate'),
          show_code: getStr('showCode'),
          venue_code: getStr('venueCode'),
          description: null as string | null,
          image_url: null as string | null,
          is_active: true,
          is_deleted: false,
        };

        const detEventRecord = existingDetEvent
          ? await detTx.det_event.update({
              where: { id: existingDetEvent.id },
              data: detEventData,
            })
          : await detTx.det_event.create({
              data: detEventData,
            });

        const checkVenue = await detTx.det_venue.findFirst({
          where: {
            venue_code: getStr('venueCode'),
          },
        });
        if (!checkVenue) {
          await detTx.det_venue.create({
            data: {
              venue_code: getStr('venueCode'),
              name: '-',
              is_active: true,
              is_deleted: false,
            },
          });
        }

        const buildDetKeyedDescription = (name: string, detId: number) => `DET-${name}-${detId}`;

        /** DET price category id → local ticket_class.id after upsert */
        const detCategoryIdToTicketClassId = new Map<number, number>();

        if (priceCategories.length > 0) {
          for (const item of priceCategories) {
            const detCategoryId = getNum(item['id']);
            const catNameRaw = String(item['name'] ?? '').trim();
            const code = String(item['code'] ?? '').trim();
            const displayName = catNameRaw || code || `Category ${detCategoryId}`;
            const detDesc = buildDetKeyedDescription(displayName, detCategoryId);

            let ticketClass = await detTx.ticket_class.findFirst({
              where: {
                organization_id,
                name: displayName,
              },
            });

            if (!ticketClass) {
              ticketClass = await detTx.ticket_class.create({
                data: {
                  organization_id,
                  name: displayName,
                  description: detDesc,
                  is_active: true,
                  is_deleted: false,
                },
              });
            } else if (ticketClass.is_deleted) {
              ticketClass = await detTx.ticket_class.update({
                where: { id: ticketClass.id },
                data: {
                  is_deleted: false,
                  is_active: true,
                  name: displayName,
                },
              });
            }

            detCategoryIdToTicketClassId.set(detCategoryId, ticketClass.id);

            const existingDetEventCategory = await detTx.det_event_category.findFirst({
              where: {
                event_id: detEventRecord.id,
                code,
              },
            });

            if (existingDetEventCategory) {
              await detTx.det_event_category.update({
                where: { id: existingDetEventCategory.id },
                data: {
                  det_category_id: detCategoryId,
                  name: displayName,
                  description: null,
                  ticket_class_id: ticketClass.id,
                  max_qty_per_transaction: getNum(item['maxQtyPerTransaction']),
                  is_active: true,
                  is_deleted: false,
                },
              });
            } else {
              await detTx.det_event_category.create({
                data: {
                  event_id: detEventRecord.id,
                  det_category_id: detCategoryId,
                  code,
                  name: displayName,
                  description: null,
                  ticket_class_id: ticketClass.id,
                  max_qty_per_transaction: getNum(item['maxQtyPerTransaction']),
                  is_active: true,
                  is_deleted: false,
                },
              });
            }
          }
        }

        if (sections.length > 0) {
          for (const item of sections) {
            const detSectionId = getNum(item['id']);
            const sectionCode = String(item['code'] ?? '');

            const existingSection = await detTx.det_event_section.findFirst({
              where: {
                event_id: detEventRecord.id,
                det_section_id: detSectionId,
                code: sectionCode,
              },
            });

            const sectionData = {
              event_id: detEventRecord.id,
              det_section_id: detSectionId,
              code: sectionCode,
              name: String(item['name'] ?? ''),
              description: null as string | null,
              det_price_category_id: getNum(item['categoryId']),
              capacity: getNum(item['capacity']),
              comps: getNum(item['comps']),
              holds: getNum(item['holds']),
              is_ga: Boolean(item['isGA']),
              is_active: true,
              is_deleted: false,
            };

            if (existingSection) {
              await detTx.det_event_section.update({
                where: { id: existingSection.id },
                data: sectionData,
              });
            } else {
              await detTx.det_event_section.create({
                data: sectionData,
              });
            }
          }
        }

        const clearPriceCardChildren = async (priceCardId: number) => {
          const cls = await detTx.price_card_class.findMany({
            where: { price_card_id: priceCardId },
            select: { id: true },
          });
          for (const row of cls) {
            await detTx.price_card_ticket_types.deleteMany({
              where: { price_card_class_id: row.id },
            });
          }
          await detTx.price_card_class.deleteMany({
            where: { price_card_id: priceCardId },
          });
        };

        let discountPriceCardClasses: Array<{
          tag: string;
          price_card_id: number;
        }> = [];

        if (priceTypes.length > 0) {
          let allPriceCardClasses: Array<{
            ticket_class_id: number;
            ticket_class_name: string;
            type: string;
            type_code: string;
            price: Prisma.Decimal;
            tag: string;
            price_card_id: number;
          }> = [];

          const retagPriceClassRows = (ticketClassId: number): void => {
            const sameClassIndexes: number[] = [];
            for (let i = 0; i < allPriceCardClasses.length; i++) {
              if (allPriceCardClasses[i]?.ticket_class_id === ticketClassId) {
                sameClassIndexes.push(i);
              }
            }
            if (sameClassIndexes.length === 0) return;

            let maxIndex = sameClassIndexes[0] as number;
            for (const idx of sameClassIndexes) {
              const row = allPriceCardClasses[idx];
              const maxRow = allPriceCardClasses[maxIndex];
              if (row && maxRow && row.price.greaterThan(maxRow.price)) {
                maxIndex = idx;
              }
            }

            const maxRow = allPriceCardClasses[maxIndex];
            if (!maxRow) return;

            for (const idx of sameClassIndexes) {
              const row = allPriceCardClasses[idx];
              if (!row) continue;
              if (row.price.greaterThanOrEqualTo(maxRow.price)) {
                row.tag = 'Regular';
                continue;
              }

              const discountPct = maxRow.price.minus(row.price).div(maxRow.price).mul(100);
              const roundedDiscountPct = Number(
                discountPct.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toString(),
              );
              row.tag = roundedDiscountPct > 0 ? `Discounted ${roundedDiscountPct}%` : 'Discounted';
            }
          };

          for (const item of priceTypes) {
            const detPriceTypeId = getNum(item['id']);
            const typeNameRaw = String(item['name'] ?? '').trim();
            const typeCode = String(item['code'] ?? '').trim();
            const displayTypeName = typeNameRaw || typeCode || `Type ${detPriceTypeId}`;
            // const typeDesc = buildDetKeyedDescription(displayTypeName, detPriceTypeId);

            // console.log("typeDesc",priceTypes,performanceCodeInput)

            const nestedCreates: Array<{
              ticket_class_id: number;
              price: Prisma.Decimal;
            }> = [];

            const matchesTicketPriceForPriceType = (
              tp: Record<string, unknown>,
              detCatId: number,
            ): boolean => {
              if (getNum(tp['categoryId']) !== detCatId) {
                return false;
              }
              if (getNum(tp['typeId']) !== detPriceTypeId) {
                return false;
              }
              const rowTypeCode = String(tp['typeCode'] ?? '').trim();
              if (typeCode || rowTypeCode) {
                return rowTypeCode === typeCode;
              }
              return true;
            };

            for (const cat of priceCategories) {
              const detCatId = getNum(cat['id']);
              const ticketClassId = detCategoryIdToTicketClassId.get(detCatId);
              if (ticketClassId === undefined) {
                continue;
              }
              const tpRow = ticketPrices.find((tp: Record<string, unknown>) =>
                matchesTicketPriceForPriceType(tp, detCatId),
              );
              const rawMinor = tpRow ? getNum(tpRow['price']) : 0;
              const priceMajor = new Prisma.Decimal(rawMinor).div(new Prisma.Decimal(100));
              if (priceMajor.isZero()) {
                continue;
              }
              nestedCreates.push({
                ticket_class_id: ticketClassId,
                price: priceMajor,
              });

              // console.log("nestedCreates.",nestedCreates)

              allPriceCardClasses.push({
                ticket_class_id: ticketClassId,
                ticket_class_name: String(cat['name'] ?? ''),
                type: displayTypeName,
                type_code: typeCode,
                price: priceMajor,
                tag: 'Regular',
                price_card_id: 0,
              });
              retagPriceClassRows(ticketClassId);
            }
          }
          // console.log("allPriceCardClasses",allPriceCardClasses)

          if (allPriceCardClasses.length > 0) {
            const markerPrefix = `DET-AUTO-PRICECARD:${performanceCode}:`;
            const activeTagSet = new Set(allPriceCardClasses.map(row => row.tag));
            const existingAutoCards = await detTx.price_card.findMany({
              where: {
                business_unit_id: product.business_unit_id,
                is_deleted: false,
                description: { startsWith: markerPrefix },
              },
              select: { id: true, description: true },
            });

            for (const existingCard of existingAutoCards) {
              const currentTag = String(existingCard.description ?? '').replace(markerPrefix, '');
              if (!activeTagSet.has(currentTag)) {
                await clearPriceCardChildren(existingCard.id);
                await detTx.price_card.update({
                  where: { id: existingCard.id },
                  data: { is_active: false, is_deleted: true },
                });
              }
            }

            let adultTicketType = await detTx.ticket_type.findFirst({
              where: {
                organization_id,
                name: { equals: 'Adult' },
                is_deleted: false,
              },
            });
            if (!adultTicketType) {
              adultTicketType = await detTx.ticket_type.create({
                data: {
                  organization_id,
                  name: 'Adult',
                  description: 'Auto-created for DET price card sync',
                  is_active: true,
                  is_deleted: false,
                },
              });
            }

            const groupedByTag = new Map<string, typeof allPriceCardClasses>();
            for (const row of allPriceCardClasses) {
              const existing = groupedByTag.get(row.tag) ?? [];
              existing.push(row);
              groupedByTag.set(row.tag, existing);
            }

            for (const [tag, rows] of groupedByTag.entries()) {
              const uniqueClassRows = new Map<number, (typeof allPriceCardClasses)[number]>();
              for (const row of rows) {
                const existing = uniqueClassRows.get(row.ticket_class_id);
                if (!existing || row.price.lessThan(existing.price)) {
                  uniqueClassRows.set(row.ticket_class_id, row);
                }
              }

              const cardDescription = `${markerPrefix}${tag}`;
              const cardName = `${performanceCode} - ${tag}`;
              let priceCard = await detTx.price_card.findFirst({
                where: {
                  business_unit_id: product.business_unit_id,
                  description: cardDescription,
                  is_deleted: false,
                },
              });

              if (priceCard) {
                // console.log("priceCard1",priceCard)
                await detTx.price_card.update({
                  where: { id: priceCard.id, is_deleted: false },
                  data: {
                    name: cardName,
                    is_active: true,
                    is_deleted: false,
                  },
                });
                await clearPriceCardChildren(priceCard.id);
              } else {
                priceCard = await detTx.price_card.create({
                  data: {
                    business_unit_id: product.business_unit_id,
                    name: cardName,
                    description: cardDescription,
                    price_on_class: false,
                    is_active: true,
                    is_deleted: false,
                  },
                });
                console.log('pricecard2', priceCard);
              }

              console.log('uniqueClassRows', uniqueClassRows);

              discountPriceCardClasses.push({
                tag: tag,
                price_card_id: priceCard.id,
              });

              for (const classRow of uniqueClassRows.values()) {
                const priceCardClass = await detTx.price_card_class.create({
                  data: {
                    price_card_id: priceCard.id,
                    ticket_class_id: classRow.ticket_class_id,
                  },
                });

                await detTx.price_card_ticket_types.create({
                  data: {
                    price_card_class_id: priceCardClass.id,
                    ticket_type_id: adultTicketType.id,
                    price: classRow.price,
                  },
                });
              }
            }
          }
        }

        if (ticketPrices.length > 0) {
          for (const item of ticketPrices) {
            const detTicketPriceId = getNum(item['id']);
            const priceTag =
              typeof item['priceTag'] === 'string' && item['priceTag'].trim()
                ? String(item['priceTag'])
                : null;
            const categoryId = getNum(item['categoryId']);
            const typeId = getNum(item['typeId']);

            const existingDetEventTicketPrice = await detTx.det_event_ticket_price.findFirst({
              where: {
                event_id: detEventRecord.id,
                det_ticket_price_id: detTicketPriceId,
                category_id: categoryId,
                type_id: typeId,
                price_tag: priceTag,
              },
            });

            const ticketPriceData = {
              event_id: detEventRecord.id,
              det_ticket_price_id: detTicketPriceId,
              price_tag: priceTag,
              index_number: getNum(item['indexNumber']),
              sheet_id: getNum(item['sheetId']),
              sheet_name:
                typeof item['sheetName'] === 'string' && item['sheetName'].trim()
                  ? String(item['sheetName'])
                  : null,
              category_id: categoryId,
              category_code: getNum(item['categoryCode'], 0) || null,
              type_id: typeId,
              type_code:
                typeof item['typeCode'] === 'string' && item['typeCode'].trim()
                  ? String(item['typeCode'])
                  : null,
              fee_id: typeof item['feeId'] === 'string' ? item['feeId'] : null,
              fee_code:
                typeof item['feeCode'] === 'string' && item['feeCode'].trim()
                  ? String(item['feeCode'])
                  : null,
              face_value: getNum(item['faceValue']),
              price: getNum(item['price']),
              face_value_gst: getNum(item['faceValueGst']),
              gst: getNum(item['gst']),
              gst_rate: getNum(item['gstRate']),
              is_active: true,
              is_deleted: false,
            };

            if (existingDetEventTicketPrice) {
              await detTx.det_event_ticket_price.update({
                where: { id: existingDetEventTicketPrice.id },
                data: ticketPriceData,
              });
            } else {
              await detTx.det_event_ticket_price.create({
                data: ticketPriceData,
              });
            }
          }
        }

        console.log('discountPriceCardClasses', discountPriceCardClasses);

        for (const priceCardClass of discountPriceCardClasses) {
          if (priceCardClass.tag !== 'Regular') {
            console.log('priceCardClass', priceCardClass);
            const tagCodePart = priceCardClass.tag
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, '_')
              .replace(/^_+|_+$/g, '')
              .slice(0, 30);
            const voucherCode = `${performanceCode}_${tagCodePart}`.slice(0, 60);
            const existingVoucher = await detTx.voucher.findFirst({
              where: { code: voucherCode, is_deleted: false },
              select: { id: true },
            });
            if (!existingVoucher) {
              const now = new Date();
              const nowDate = now.toISOString().slice(0, 10);
              const nowPlus90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
              const nowPlus90Date = nowPlus90.toISOString().slice(0, 10);
              const voucherPayload: CreateVoucherPromotionPayloadForDet = {
                name: `${performanceCode} - ${priceCardClass.tag}`,
                description: `DET auto voucher for ${priceCardClass.tag}`,
                business_unit_id: product.business_unit_id,
                is_price_card_based: true,

                code: voucherCode,
                start_date: nowDate,
                end_date: nowPlus90Date,
                price_card_id: priceCardClass.price_card_id,
                product_id: product.id,
              };

              console.log('voucherPayload', voucherPayload);

              await new VoucherPromotionService().createVoucherPromotionForDet(
                detTx,
                organization_id,
                voucherPayload,
              );
            }
          }
        }

        return detEventRecord;
      });

      return {
        performance_code: detEvent.performance_code,
        det_api_response: performanceMap,
        event_id: detEvent.id,
        product_id: detEvent.product_id,
        synced_at: new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof DetApiError) {
        throw err;
      }
      console.log(err);
      throw new Error('Failed to sync DET performance data');
    }
  }

  async getAllTimeSlotRanges(
    business_unit_id: number,
    location_id: number | null,
    sub_location_id: number | null,
  ) {
    if (!business_unit_id) {
      throw new Error('A business unit is required');
    }
    // if (sub_location_id && !location_id) {
    //   throw new Error('Location is required if sub location is provided');
    // }

    const timeSlotRanges = await prisma.time_slot_distribution_mapper.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        business_unit_id,
        ...(location_id && { location_id }),
        ...(sub_location_id && { sub_location: { id: sub_location_id } }),
      },
      select: {
        time_slot_range: {
          select: {
            id: true,
            start_time: true,
            end_time: true,
          },
        },
      },
    });

    const transformedTimeSlotRanges = timeSlotRanges.map(timeSlotRange => ({
      id: timeSlotRange.time_slot_range.id,
      start_time: formatTimeToString(timeSlotRange.time_slot_range.start_time),
      end_time: formatTimeToString(timeSlotRange.time_slot_range.end_time),
    }));
    return transformedTimeSlotRanges;
  }

  async getBundleItems(organization_id: number, product_id?: number) {
    // console.log('product_id', product_id);

    const bundleItems = await prisma.product.findMany({
      where: {
        organization_id,
        is_deleted: false,
        id: product_id
          ? {
              not: product_id,
            }
          : undefined,
      },
      select: {
        id: true,
        name: true,
        description: true,
        images: {
          select: {
            imageUrl: true,
          },
        },
      },
    });

    const transformedBundleItems = bundleItems.map(item => ({
      id: item.id,
      name: item.name,
      description: item.description,
      image_url: item.images?.[0]?.imageUrl ?? null,
    }));

    return transformedBundleItems;
  }

  async getProductsByDistributionChannel(
    businessUnitId: number,
    user: AuthenticatedRequest['user'],
    productType?: 'SINGLE' | 'BUNDLE' | 'COURSE' | 'PRIVATE_SESSION' | 'EVENT' | 'CASH_CARD',
    status?:
      | 'DRAFT'
      | 'PUBLISHED'
      | 'ARCHIVED'
      | 'PRIVATE'
      | 'OPEN_TO_SALE'
      | 'SALE_OPENING_SOON'
      | 'OPEN_TO_REGISTER',
  ) {
    const { organization, business_unit, location, sub_location } = user.data_scope;

    // Build base where clause with data scope restrictions
    const baseWhere: any = {
      is_deleted: false,
      ...(status ? { status } : {}),
      ...(isOrganizationUser(user.data_scope) ? { organization_id: organization } : {}),
      ...(isLocationUser(user.data_scope) ? { location_id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { sub_location_id: { in: sub_location } } : {}),
    };

    // Find products where:
    // 1. business_unit_id matches (default distribution channel)
    // OR
    // 2. There's a product_distribution_channel entry with matching business_unit_id (additional distribution channels)
    const products = await prisma.product.findMany({
      where: {
        ...baseWhere,
        ...(productType ? { product_type: productType } : {}),
        OR: [
          // Default distribution channel
          { business_unit_id: businessUnitId },
          // Additional distribution channels
          {
            productDistributionChannels: {
              some: {
                business_unit_id: businessUnitId,
              },
            },
          },
        ],
      },
      select: {
        id: true,
        name: true,
        sku: true,
        description: true,
        product_type: true,
        status: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
        is_deleted: true,
        is_tax_inclusive: true,
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    // Apply business unit data scope filter if user is restricted to specific business units
    let filteredProducts = products;
    if (isBusinessUnitUser(user.data_scope)) {
      filteredProducts = products.filter(
        p => p.business_unit_id && business_unit.includes(p.business_unit_id),
      );
    }

    return filteredProducts;
  }

  /**
   * Get ticket types for given product IDs
   * Fetches ticket types that are associated with the products through:
   * 1. Reservation items (direct relationship)
   * 2. Price cards -> price card classes -> ticket types
   */
  async getTicketTypesByProducts(productIds: number[], organizationId: number) {
    if (!productIds || productIds.length === 0) {
      return [];
    }

    // Get ticket types from reservation items
    const reservationTicketTypes = await prisma.reservation_item.findMany({
      where: {
        product_id: { in: productIds },
        reservation: {
          is_deleted: false,
        },
      },
      select: {
        ticket_type_id: true,
        ticket_type: {
          select: {
            id: true,
            name: true,
            description: true,
            is_active: true,
          },
        },
      },
      distinct: ['ticket_type_id'],
    });

    // Get ticket types from price cards
    const priceCardTicketTypes = await prisma.product_price.findMany({
      where: {
        product_id: { in: productIds },
        product: {
          is_deleted: false,
          organization_id: organizationId,
        },
        price_card: {
          is_deleted: false,
        },
      },
      select: {
        price_card: {
          select: {
            priceCardClasses: {
              select: {
                priceCardTicketTypes: {
                  select: {
                    ticket_type: {
                      select: {
                        id: true,
                        name: true,
                        description: true,
                        is_active: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // Combine and deduplicate ticket types
    const ticketTypeMap = new Map<number, any>();

    // Add from reservation items
    reservationTicketTypes.forEach(item => {
      if (item.ticket_type && item.ticket_type.is_active) {
        ticketTypeMap.set(item.ticket_type.id, {
          id: item.ticket_type.id,
          name: item.ticket_type.name,
          description: item.ticket_type.description,
        });
      }
    });

    // Add from price cards
    priceCardTicketTypes.forEach(productPrice => {
      productPrice.price_card?.priceCardClasses?.forEach(priceCardClass => {
        priceCardClass.priceCardTicketTypes?.forEach(pctt => {
          if (pctt.ticket_type && pctt.ticket_type.is_active) {
            ticketTypeMap.set(pctt.ticket_type.id, {
              id: pctt.ticket_type.id,
              name: pctt.ticket_type.name,
              description: pctt.ticket_type.description,
            });
          }
        });
      });
    });

    return Array.from(ticketTypeMap.values());
  }
}
