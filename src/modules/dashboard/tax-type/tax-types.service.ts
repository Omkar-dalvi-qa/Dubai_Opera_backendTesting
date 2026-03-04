import { Decimal } from '@prisma/client/runtime/client';
import { prisma } from '../../../config/prisma';
import { GetAllTaxTypesParams, TaxTypePayload, UpdateTaxTypePayload } from './tax-types.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { $Enums } from '@prisma/client';

function toDecimal(value: string | number | undefined) {
  if (value === undefined) {
    throw new Error('Tax value is required');
  }
  return new Decimal(typeof value === 'string' ? value : value.toString());
}

export class TaxTypeService {
  async getAllTaxTypes(params: GetAllTaxTypesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'description' },
      ],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.tax_type,
    });

    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    const { is_active: _, ...whereWithoutActive } = where as any;
    const whereClause = {
      ...whereWithoutActive,
      is_deleted: false,
      ...(is_limited ? { is_active: true } : {}),
    };

    const selectFields = is_limited
      ? {
        id: true,
        name: true,
        is_active: true, // Include is_active so client can verify/filter if needed
      }
      : {
        id: true,
        name: true,
        code: true,
        description: true,
        value: true,
        type: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      };

    const [taxTypes, total] = await Promise.all([
      prisma.tax_type.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.tax_type.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Tax Types',
        key: 'tax_types',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: false,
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
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 200,
          sortable: false,
        },
        {
          key: 'value',
          title: 'Value',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'type',
          title: 'Type',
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
      data: taxTypes,
    };

    return { taxTypes: dataToSend, total };
  }

  async getTaxTypeById(id: number) {
    const taxTypeData = await prisma.tax_type.findFirst({
      where: { id, is_deleted: false },
    });

    if (!taxTypeData) {
      throw new Error('Tax type was not found');
    }

    const taxType = {
      name: taxTypeData.name,
      code: taxTypeData.code,
      description: taxTypeData.description,
      value: taxTypeData.value,
      type: taxTypeData.type,
      is_active: taxTypeData.is_active,
    };

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Tax Type',
    //     key: 'tax_type',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'Sales Tax',
    //     },
    //     {
    //       key: 'code',
    //       label: 'Code',
    //       type: 'text',
    //       required: false,
    //       placeholder: 'ST',
    //     },
    //     {
    //       key: 'description',
    //       label: 'Description',
    //       type: 'textarea',
    //       required: false,
    //       placeholder: 'Standard sales tax applied to all transactions',
    //     },
    //     {
    //       key: 'value',
    //       label: 'Value',
    //       type: 'text',
    //       required: true,
    //       placeholder: '8.5',
    //     },
    //     {
    //       key: 'type',
    //       label: 'Type',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'percentage',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: taxType,
    // };

    return taxType;
  }

  async createTaxType(payload: TaxTypePayload) {
    const { name, code, description, type, is_active = true } = payload;

    if (code) {
      const duplicateCode = await prisma.tax_type.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('A tax type with this code already exists');
      }
    }

    const duplicateName = await prisma.tax_type.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('A tax type with this name already exists');
    }

    const taxType = await prisma.tax_type.create({
      data: {
        name,
        code: code ?? null,
        description: description ?? null,
        value: toDecimal(payload.value),
        type: type as $Enums.TaxType,
        is_active,
        is_deleted: false,
      },
    });

    return taxType;
  }

  async updateTaxType(id: number, payload: UpdateTaxTypePayload) {
    const existingTaxType = await prisma.tax_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTaxType) {
      throw new Error('Tax type was not found');
    }

    if (payload.code !== undefined && payload.code !== existingTaxType.code) {
      if (payload.code) {
        const duplicateCode = await prisma.tax_type.findFirst({
          where: {
            id: { not: id },
            code: payload.code,
            is_deleted: false,
          },
        });

        if (duplicateCode) {
          throw new Error('A tax type with this code already exists');
        }
      }
    }

    if (payload.name !== undefined && payload.name !== existingTaxType.name) {
      const duplicateName = await prisma.tax_type.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('A tax type with this name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.value !== undefined) {
      updateData.value = toDecimal(payload.value);
    }
    if (payload.type !== undefined) {
      updateData.type = payload.type;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedTaxType = await prisma.tax_type.update({
      where: { id },
      data: updateData,
    });

    return updatedTaxType;
  }

  async deleteTaxType(id: number) {
    const existingTaxType = await prisma.tax_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTaxType) {
      throw new Error('Tax type was not found');
    }

    // Make name and code unique by appending timestamp to avoid unique constraint violation
    const timestamp = Date.now();
    const uniqueName = `${existingTaxType.name}_deleted_${timestamp}`;
    const uniqueCode = existingTaxType.code 
      ? `${existingTaxType.code}_deleted_${timestamp}`
      : null;

    const deletedTaxType = await prisma.tax_type.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
        name: uniqueName,
        code: uniqueCode,
      },
    });

    return deletedTaxType;
  }

  async deleteTaxTypeBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.tax_type.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true, name: true, code: true },
    });

    const existingIds = existing.map((t) => t.id);
    let count = 0;

    for (const row of existing) {
      const timestamp = Date.now();
      const uniqueName = `${row.name}_deleted_${timestamp}`;
      const uniqueCode = row.code ? `${row.code}_deleted_${timestamp}` : null;
      await prisma.tax_type.update({
        where: { id: row.id },
        data: {
          is_deleted: true,
          is_active: false,
          name: uniqueName,
          code: uniqueCode,
        },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
