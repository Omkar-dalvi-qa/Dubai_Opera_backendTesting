import { prisma } from '@/config/prisma';
import { reservation_status, SourceEnum } from '@prisma/client';
import { AppError } from '@/middleware/errorHandler';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { getPaginationOptions } from '@/utils/pagination';
import { isBusinessUnitUser } from '@/utils/commonFunctions';
import type {
  DeactivateReservationsPayload,
  GetOpenReservationsParams,
  OpenReservationListRow,
} from './reservations.types';

function formatPosUserName(user: {
  first_name: string | null;
  last_name: string | null;
} | null): string {
  if (!user) return '—';
  const name = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();
  return name || '—';
}

function parseQueryIdList(raw: unknown): number[] {
  if (raw === undefined || raw === null || raw === '') return [];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return [Math.trunc(raw)];
  }
  const str = String(raw).trim();
  if (!str) return [];
  return str
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function buildReservationScopeConditions(user: AuthenticatedRequest['user']) {
  const { organization, business_unit } = user.data_scope;

  if (!organization) {
    throw new AppError('No organization is assigned to the user', 403);
  }

  const scopeConditions: Record<string, unknown>[] = [
    {
      OR: [
        { user: { organization_id: organization, is_deleted: false } },
        {
          terminal: {
            is_deleted: false,
            business_unit: { organization_id: organization },
          },
        },
      ],
    },
  ];

  if (isBusinessUnitUser(user.data_scope) && business_unit.length > 0) {
    scopeConditions.push({
      OR: [
        { user: { business_unit_id: { in: business_unit } } },
        { terminal: { business_unit_id: { in: business_unit } } },
      ],
    });
  }

  return { scopeConditions, organization };
}

function resolveSaleChannelLabel(
  record: {
    source: SourceEnum;
    terminal_id: number | null;
  },
  channelNameByCode: Map<string, string>,
): string {
  if (record.source === SourceEnum.EXTERNAL) {
    return channelNameByCode.get('THIRD_PARTY') ?? 'Third Party';
  }
  if (record.terminal_id != null) {
    return channelNameByCode.get('POS') ?? 'Point of Sale';
  }
  return channelNameByCode.get('WEB') ?? 'Web';
}

export class ReservationsService {
  private async getBookedReservationIds(): Promise<string[]> {
    const rows = await prisma.booking_record.findMany({
      where: { is_deleted: false },
      select: { reservation_id: true },
      distinct: ['reservation_id'],
    });
    return rows.map((row) => row.reservation_id);
  }

  private async buildSaleChannelFilter(
    saleChannelIds: number[],
  ): Promise<Record<string, unknown> | null> {
    if (!saleChannelIds.length) return null;

    const channels = await prisma.sale_channel.findMany({
      where: { id: { in: saleChannelIds }, is_deleted: false },
      select: { id: true, code: true },
    });

    if (!channels.length) {
      return { id: { in: [] as string[] } };
    }

    const conditions: Record<string, unknown>[] = [];
    const hasThirdParty = channels.some((ch) => ch.code === 'THIRD_PARTY');
    const hasDirectChannels = channels.some((ch) => ch.code !== 'THIRD_PARTY');

    if (hasThirdParty) {
      conditions.push({ source: SourceEnum.EXTERNAL });
    }
    if (hasDirectChannels) {
      conditions.push({ source: SourceEnum.DIRECT });
    }

    if (!conditions.length) return null;
    return conditions.length === 1 ? conditions[0]! : { OR: conditions };
  }

  async getOpenReservations(
    params: GetOpenReservationsParams,
    user: AuthenticatedRequest['user'],
  ) {
    const { page, limit, search, sort, is_all, sale_channel_id, external_distributor_id } =
      params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);
    const now = new Date();
    const { scopeConditions, organization } = buildReservationScopeConditions(user);
    const bookedReservationIds = await this.getBookedReservationIds();
    const saleChannelFilterIds = parseQueryIdList(sale_channel_id);

    const queryForBuilder: Record<string, unknown> = { search, sort };
    if (external_distributor_id) {
      queryForBuilder['external_distributor_id'] = external_distributor_id;
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: queryForBuilder,
      searchFields: [
        { field: 'order_number' },
        { field: 'customer_name' },
        { field: 'email' },
        { field: 'phone' },
      ],
      filterFields: [
        {
          key: 'external_distributor_id',
          field: 'external_distributor_id',
          type: 'number',
        },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'expires_at', field: 'expires_at' },
        { key: 'order_number', field: 'order_number' },
        { key: 'grand_total', field: 'grand_total' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.reservation,
    });

    const saleChannelFilter = await this.buildSaleChannelFilter(saleChannelFilterIds);

    const where = {
      AND: [
        ...(queryWhere?.AND ?? (Object.keys(queryWhere).length ? [queryWhere] : [])),
        ...scopeConditions,
        { is_deleted: false },
        { is_active: true },
        { status: reservation_status.ACTIVE },
        { expires_at: { gt: now } },
        { transactions: { none: { is_deleted: false } } },
        ...(bookedReservationIds.length > 0
          ? [{ id: { notIn: bookedReservationIds } }]
          : []),
        ...(saleChannelFilter ? [saleChannelFilter] : []),
      ],
    };

    const distributorWhere = {
      is_deleted: false,
      is_active: true,
      organization_id: organization,
    };

    const [records, total, saleChannels, distributors] = await Promise.all([
      prisma.reservation.findMany({
        where,
        skip,
        take,
        orderBy,
        select: {
          id: true,
          order_number: true,
          customer_name: true,
          email: true,
          phone: true,
          source: true,
          terminal_id: true,
          created_at: true,
          expires_at: true,
          sub_total: true,
          tax_amount: true,
          discount_amount: true,
          grand_total: true,
          user: {
            select: { first_name: true, last_name: true },
          },
          terminal: {
            select: { name: true },
          },
          external_distributor: {
            select: { name: true },
          },
        },
      }),
      prisma.reservation.count({ where }),
      prisma.sale_channel.findMany({
        where: { is_deleted: false, is_active: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      }),
      prisma.distributor.findMany({
        where: distributorWhere,
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const channelNameByCode = new Map(
      saleChannels.map((channel) => [channel.code, channel.name]),
    );

    const transformedRows: OpenReservationListRow[] = records.map((record) => ({
      id: record.id,
      order_number: record.order_number,
      customer_name: record.customer_name ?? '—',
      email: record.email ?? '—',
      phone: record.phone ?? '—',
      terminal: record.terminal?.name ?? '—',
      pos_user: formatPosUserName(record.user),
      sale_channel: resolveSaleChannelLabel(record, channelNameByCode),
      distributor: record.external_distributor?.name ?? '—',
      created_at: record.created_at,
      expires_at: record.expires_at,
      sub_total: Number(record.sub_total),
      tax_amount: Number(record.tax_amount),
      discount_amount: Number(record.discount_amount),
      grand_total: Number(record.grand_total),
      source: record.source,
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Open Reservations',
        key: 'reservations',
        showSearch: true,
        showAdd: false,
        addType: 'page' as const,
        showDateRangeFilter: false,
        showActionColumn: false,
        showBulkDelete: true,
        showExportPdf: false,
        showExportExcel: false,
        autoRefresh: true,
        autoRefreshIntervalSeconds: 30,
        filterBy: [
          {
            key: 'sale_channel_id',
            label: 'Sale Channel',
            type: 'multiSelect' as const,
            options: saleChannels.map((channel) => ({
              label: channel.name || channel.code,
              value: channel.id,
            })),
          },
          {
            key: 'external_distributor_id',
            label: 'Distributor',
            type: 'multiSelect' as const,
            options: distributors.map((distributor) => ({
              label: distributor.name,
              value: distributor.id,
            })),
          },
        ],
      },
      tableHeader: [
        { key: 'order_number', title: 'Order Number', type: 'text', width: 160, sortable: true },
        { key: 'sale_channel', title: 'Sale Channel', type: 'text', width: 130, sortable: false },
        { key: 'distributor', title: 'Distributor', type: 'text', width: 140, sortable: false },
        { key: 'terminal', title: 'Terminal', type: 'text', width: 140, sortable: true },
        { key: 'pos_user', title: 'POS User', type: 'text', width: 140, sortable: true },
        { key: 'customer_name', title: 'Customer Name', type: 'text', width: 160, sortable: true },
        { key: 'email', title: 'Email', type: 'text', width: 180, sortable: true },
        { key: 'phone', title: 'Phone', type: 'text', width: 120, sortable: true },
        { key: 'created_at', title: 'Created At', type: 'datetime', width: 160, sortable: true },
        { key: 'expires_at', title: 'Expires At', type: 'datetime', width: 160, sortable: true },
        { key: 'sub_total', title: 'Sub Total', type: 'number', width: 110, sortable: true },
        { key: 'discount_amount', title: 'Discount', type: 'number', width: 110, sortable: true },
        { key: 'tax_amount', title: 'Tax', type: 'number', width: 100, sortable: true },
        { key: 'grand_total', title: 'Grand Total', type: 'number', width: 120, sortable: true },
        { key: 'source', title: 'Source', type: 'text', width: 100, sortable: true },
      ],
      data: transformedRows,
    };

    return { reservations: dataToSend, total };
  }

  async deactivateReservations(
    payload: DeactivateReservationsPayload,
    user: AuthenticatedRequest['user'],
  ) {
    const uniqueIds = [...new Set(payload.ids.map((id) => id.trim()).filter(Boolean))];
    if (!uniqueIds.length) {
      throw new AppError('At least one reservation id is required', 400);
    }

    const { scopeConditions } = buildReservationScopeConditions(user);

    const result = await prisma.reservation.updateMany({
      where: {
        AND: [
          { id: { in: uniqueIds } },
          { is_deleted: false },
          ...scopeConditions,
        ],
      },
      data: { is_active: false },
    });

    return {
      requested_count: uniqueIds.length,
      updated_count: result.count,
    };
  }
}
