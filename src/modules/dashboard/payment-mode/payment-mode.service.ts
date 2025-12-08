import { prisma } from '../../../config/prisma';
import { GetAllPaymentModesParams, CreatePaymentModePayload, UpdatePaymentModePayload } from './payment-mode.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class PaymentModeService {
  async getAllPaymentModes(params: GetAllPaymentModesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'description' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'id', field: 'id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.payment_mode,
    });

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    if (is_active !== undefined && is_active !== null) {
      where.is_active = is_active;
    }

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          code: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          description: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [paymentModes, total] = await Promise.all([
      prisma.payment_mode.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.payment_mode.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Payment Modes',
        key: 'payment-modes',
        showSearch: true,
        showAdd: true,
        addType: 'page',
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
          width: 200,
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
          width: 250,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Status',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
      ],
      data: paymentModes,
    };

    return { paymentModes: dataToSend, total };
  }

  async getPaymentModeById(id: string) {
    let paymentMode = {};
    if (id !== 'new') {
      const paymentModeData = await prisma.payment_mode.findFirst({
        where: {
          id,
          is_deleted: false,
        },
      });

      if (!paymentModeData) {
        throw new Error('Payment mode not found');
      }

      paymentMode = paymentModeData;
    }

    return paymentMode;
  }

  async createPaymentMode(payload: CreatePaymentModePayload) {
    const { name, code, description, is_active = true } = payload;

    // Check for duplicate name
    const duplicateName = await prisma.payment_mode.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Payment mode name already exists');
    }

    // Check for duplicate code if provided
    if (code) {
      const duplicateCode = await prisma.payment_mode.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Payment mode code already exists');
      }
    }

    const paymentMode = await prisma.payment_mode.create({
      data: {
        name,
        code: code ?? null,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return paymentMode;
  }

  async updatePaymentMode(id: string, payload: UpdatePaymentModePayload) {
    const existingPaymentMode = await prisma.payment_mode.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingPaymentMode) {
      throw new Error('Payment mode not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.payment_mode.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Payment mode name already exists');
      }
      updateData.name = payload.name;
    }

    if (payload.code !== undefined) {
      // Check for duplicate code if code is being updated
      if (payload.code) {
        const duplicateCode = await prisma.payment_mode.findFirst({
          where: {
            id: { not: id },
            code: payload.code,
            is_deleted: false,
          },
        });

        if (duplicateCode) {
          throw new Error('Payment mode code already exists');
        }
      }
      updateData.code = payload.code ?? null;
    }

    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedPaymentMode = await prisma.payment_mode.update({
      where: { id },
      data: updateData,
    });

    return updatedPaymentMode;
  }

  async deletePaymentMode(id: string) {
    const existingPaymentMode = await prisma.payment_mode.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingPaymentMode) {
      throw new Error('Payment mode not found');
    }

    // Check if payment mode is used in any transactions
    const transactionPaymentCount = await prisma.transaction_payment.count({
      where: {
        payment_mode_id: id,
      },
    });

    if (transactionPaymentCount > 0) {
      throw new Error('Cannot delete payment mode as it is associated with transactions');
    }

    // Check if payment mode is used in any bank offers
    const bankOfferCount = await prisma.bank_offer.count({
      where: {
        payment_mode_id: id,
      },
    });

    if (bankOfferCount > 0) {
      throw new Error('Cannot delete payment mode as it is associated with bank offers');
    }

    // Soft delete
    const deletedPaymentMode = await prisma.payment_mode.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedPaymentMode;
  }
}

