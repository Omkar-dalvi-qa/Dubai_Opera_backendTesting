import { prisma } from '@/config/prisma';
import { GetAllDetLogsParams } from './det-logs.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

function normalizeDetLogsOrderBy(orderBy: unknown): any[] {
  const fallback = [{ id: 'desc' as const }];
  if (!Array.isArray(orderBy) || orderBy.length === 0) {
    return fallback;
  }
  const invalid = orderBy.some(
    (o: unknown) =>
      o &&
      typeof o === 'object' &&
      o !== null &&
      ('created_at' in (o as object) || 'updated_at' in (o as object)),
  );
  if (invalid) {
    return fallback;
  }
  return orderBy;
}

export class DetLogsService {
  async getAllDetLogs(params: GetAllDetLogsParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active, transaction_id } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const queryForBuilder: Record<string, unknown> = { search, sort };
    if (transaction_id != null && Number.isFinite(Number(transaction_id))) {
      queryForBuilder['transaction_id'] = Number(transaction_id);
    }

    const { where: queryWhere, orderBy: rawOrderBy } = buildPrismaQuery({
      query: queryForBuilder,
      searchFields: [
        { field: 'det_performance_code' },
        { field: 'cart_id' },
        { field: 'order_id' },
        { field: 'error_message' },
      ],
      filterFields: [{ key: 'transaction_id', field: 'transaction_id', type: 'number' }],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'transaction_id', field: 'transaction_id' },
      ],
      defaultSort: { key: 'id', sortOrder: 'desc' },
      modelWhereType: prisma.det_logs,
    });

    const orderBy = normalizeDetLogsOrderBy(rawOrderBy);

    const where: Record<string, unknown> = {
      ...queryWhere,
      is_deleted: false,
    };

    if (is_active !== undefined && is_active !== null) {
      (where as { is_active?: boolean }).is_active = is_active;
    }

    const selectFields = is_limited
      ? {
          id: true,
          transaction_id: true,
          det_performance_code: true,
          order_id: true,
        }
      : {
          id: true,
          transaction_id: true,
          det_performance_code: true,
          create_token: true,
          create_customer: true,
          create_cart: true,
          cart_id: true,
          purchase_cart: true,
          order_id: true,
          error_message: true,
          is_active: true,
          transaction: {
            select: {
              id: true,
              reservation_id: true,
              payment_date: true,
              grand_total: true,
              payment_status: true,
              reservation: {
                select: {
                  order_number: true,
                },
              },
            },
          },
        };

    const [rowsData, total] = await Promise.all([
      prisma.det_logs.findMany({
        skip,
        take,
        where: where as any,
        orderBy,
        select: selectFields as any,
      }),
      prisma.det_logs.count({ where: where as any }),
    ]);

    const rows = rowsData.map((row: any) => ({
      ...row,
      order_number: row.transaction?.reservation?.order_number ?? null,
    }));

    const dataToSend = {
      pageHeader: {
        title: 'DET logs',
        key: 'det_logs',
        showSearch: true,
        showAdd: false,
        addType: 'none',
        showDateRangeFilter: false,
        showActionColumn: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
        ],
      },
      tableHeader: [
        { key: 'id', title: 'ID', type: 'number', width: 80, sortable: true },
        { key: 'order_number', title: 'Order Number', type: 'text', width: 120, sortable: true },
        { key: 'det_performance_code', title: 'Performance code', type: 'text', width: 160, sortable: false },
        { key: 'create_token', title: 'Create token', type: 'boolean', width: 110, sortable: false },
        { key: 'create_customer', title: 'Create customer', type: 'boolean', width: 130, sortable: false },
        { key: 'create_cart', title: 'Create cart', type: 'boolean', width: 110, sortable: false },
        { key: 'cart_id', title: 'Cart ID', type: 'text', width: 160, sortable: false },
        { key: 'purchase_cart', title: 'Purchase cart', type: 'boolean', width: 120, sortable: false },
        { key: 'order_id', title: 'DET Order ID', type: 'text', width: 160, sortable: false },
        { key: 'error_message', title: 'Error', type: 'text', width: 280, sortable: false },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 90, sortable: false },
      ],
      data: rows,
    };

    return { det_logs: dataToSend, total };
  }
}
