import { prisma } from '@/config/prisma';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { GetAllCurrenciesParams, CurrencyPayload, UpdateCurrencyPayload } from './currency.types';

export class CurrencyService {
  async getAllCurrencies(params: GetAllCurrenciesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'symbol' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.currency,
    });

    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    const whereClause = {
      ...where,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          code: true,
          symbol: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          symbol: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [currencies, total] = await Promise.all([
      prisma.currency.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.currency.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Currencies',
        key: 'currencies',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Active',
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
          width: 150,
          sortable: true,
        },
        {
          key: 'code',
          title: 'Code',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'symbol',
          title: 'Symbol',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: currencies,
    };

    return { currencies: dataToSend, total };
  }

  async getCurrencyById(id: number) {
    const currencyData = await prisma.currency.findFirst({
      where: { id: id, is_deleted: false },
    });

    if (!currencyData) {
      throw new Error('Currency was not found');
    }

    return currencyData;
  }

  async createCurrency(payload: CurrencyPayload) {
    const { name, code, symbol, is_active = true } = payload;

    // Check for duplicate code (including soft-deleted ones due to unique constraint)
    const duplicateCode = await prisma.currency.findFirst({
      where: {
        code,
      },
    });

    if (duplicateCode) {
      if (duplicateCode.is_deleted) {
        throw new Error('This currency code was previously deleted. Please use a different code.');
      }
      throw new Error('A currency with this code already exists');
    }

    // Check for duplicate name (only non-deleted)
    const duplicateName = await prisma.currency.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('A currency with this name already exists');
    }

    const currency = await prisma.currency.create({
      data: {
        name,
        code,
        symbol,
        is_active,
        is_deleted: false,
      },
    });

    return currency;
  }

  async updateCurrency(id: number, payload: UpdateCurrencyPayload) {
    const existingCurrency = await prisma.currency.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingCurrency) {
      throw new Error('Currency was not found');
    }

    // Check for duplicate code if code is being updated
    if (payload.code !== undefined && payload.code !== existingCurrency.code) {
      const duplicateCode = await prisma.currency.findFirst({
        where: {
          id: { not: id },
          code: payload.code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('A currency with this code already exists');
      }
    }

    // Check for duplicate name if name is being updated
    if (payload.name !== undefined && payload.name !== existingCurrency.name) {
      const duplicateName = await prisma.currency.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('A currency with this name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code;
    }
    if (payload.symbol !== undefined) {
      updateData.symbol = payload.symbol;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedCurrency = await prisma.currency.update({
      where: { id },
      data: updateData,
    });

    return updatedCurrency;
  }

  async deleteCurrency(id: number) {
    const existingCurrency = await prisma.currency.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingCurrency) {
      throw new Error('Currency was not found');
    }

    // Append timestamp to code to ensure uniqueness when soft-deleting
    const timestamp = Date.now();
    const uniqueCode = `${existingCurrency.code}_deleted_${timestamp}`;

    const deletedCurrency = await prisma.currency.update({
      where: { id: id },
      data: {
        is_deleted: true,
        is_active: false,
        code: uniqueCode,
      },
    });

    return deletedCurrency;
  }

  async deleteCurrencyBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.currency.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true, code: true },
    });

    const existingIds = existing.map((c) => c.id);
    let count = 0;

    for (const row of existing) {
      const timestamp = Date.now();
      const uniqueCode = `${row.code}_deleted_${timestamp}`;
      await prisma.currency.update({
        where: { id: row.id },
        data: {
          is_deleted: true,
          is_active: false,
          code: uniqueCode,
        },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}

