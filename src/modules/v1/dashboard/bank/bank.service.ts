import { prisma } from '@/config/prisma';
import { CreateBankPayload, UpdateBankPayload } from './bank.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class BankService {
  bankSelectFields = {
    id: true,
    name: true,
    code: true,
    is_active: true,
    created_at: true,
    updated_at: true,
    bank_card_networks: {
      select: {
        card_network: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    },
    bin_ranges: {
      where: { is_deleted: false },
    },
  };

  async getCardNetworks(query: any) {
    const { skip, take } = getPaginationOptions(query, 50);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }],
      sortFields: [
        { key: 'name', field: 'name' },
        { key: 'created_at', field: 'created_at' },
      ],
      defaultSort: { key: 'name', sortOrder: 'asc' },
      modelWhereType: prisma.card_networks,
    });

    const isAll = query.is_all === 'true' || query.is_all === true;
    const selectFields = { id: true, name: true };

    if (isAll) {
      const data = await prisma.card_networks.findMany({ where, orderBy, select: selectFields });
      return { data, total: data.length };
    }

    const [data, total] = await Promise.all([
      prisma.card_networks.findMany({ where, orderBy, skip, take, select: selectFields }),
      prisma.card_networks.count({ where }),
    ]);

    return { data, total };
  }

  async getAllBanks(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.bank,
    });

    if (query.is_all === true || query.is_all === 'true') {
      where.AND.push({ is_active: true });
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited ? { id: true, name: true, code: true } : this.bankSelectFields;

    const [banks, total] = await Promise.all([
      prisma.bank.findMany({ skip, take, where, orderBy, select: selectFields }),
      prisma.bank.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Banks',
        key: 'banks',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: true,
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
        { key: 'name', title: 'Name', type: 'text', width: 200, sortable: true },
        { key: 'code', title: 'Code', type: 'text', width: 120, sortable: true },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 100, sortable: true },
        { key: 'created_at', title: 'Created At', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated At', type: 'date', width: 150, sortable: true },
      ],
      data: banks,
    };

    return { banks: dataToSend, total };
  }

  async getBankById(id: number) {
    const bank = await prisma.bank.findFirst({
      where: { id, is_deleted: false },
      include: {
        bin_ranges: {
          where: { is_deleted: false },
        },
        bank_card_networks: {
          include: { card_network: true },
        },
      },
    });
    if (!bank) throw new Error('Bank not found');
    return bank;
  }

  async createBank(payload: CreateBankPayload) {
    const {
      name,
      code,
      is_active,
      bin_ranges = [],
      card_network_ids = [],
      card_network_names = [],
    } = payload;

    const codeExists = await prisma.bank.findFirst({ where: { code, is_deleted: false } });
    if (codeExists) throw new Error('Bank code already exists');

    // Ensure card networks exist or create new by names
    let networkIds = [...card_network_ids];
    if (card_network_names.length) {
      for (const netName of card_network_names) {
        const existing = await prisma.card_networks.findFirst({ where: { name: netName } });
        const network =
          existing || (await prisma.card_networks.create({ data: { name: netName } }));
        networkIds.push(network.id);
      }
      networkIds = Array.from(new Set(networkIds));
    }

    const newBank = await prisma.$transaction(async tx => {
      const bank = await tx.bank.create({
        data: { name, code, is_active: is_active ?? true, is_deleted: false },
      });

      // Create BIN ranges
      if (bin_ranges.length) {
        await tx.bank_bin_ranges.createMany({
          data: bin_ranges.map(br => ({
            bank_id: bank.id,
            name: br.name,
            bin_start: br.bin_start,
            bin_end: br.bin_end,
          })),
        });
      }

      // Link card networks
      if (networkIds.length) {
        await tx.bank_card_networks.createMany({
          data: networkIds.map(cid => ({ bank_id: bank.id, card_network_id: cid })),
        });
      }

      return bank;
    });

    return newBank;
  }

  async updateBank(id: number, payload: UpdateBankPayload) {
    const existing = await prisma.bank.findFirst({ where: { id, is_deleted: false } });
    if (!existing) throw new Error('Bank not found');

    const {
      name,
      code,
      is_active,
      bin_ranges,
      card_network_ids = [],
      card_network_names = [],
    } = payload;

    // If code changing, ensure uniqueness
    if (code && code !== existing.code) {
      const codeExists = await prisma.bank.findFirst({
        where: { code, is_deleted: false, id: { not: id } },
      });
      if (codeExists) throw new Error('Bank code already exists');
    }

    // Upsert basic bank fields
    await prisma.bank.update({
      where: { id },
      data: {
        name: name ?? existing.name,
        code: code ?? existing.code,
        is_active: is_active ?? existing.is_active,
      },
    });

    if (bin_ranges) {
      await prisma.$transaction(async tx => {
        const existingRows = await tx.bank_bin_ranges.findMany({
          where: { bank_id: id, is_deleted: false },
        });
        const existingIds = new Set(existingRows.map(r => r.id));

        const referencedRows =
          existingIds.size === 0
            ? []
            : await tx.voucher_bank_offer_bin_range.findMany({
                where: { bin_range_id: { in: Array.from(existingIds) } },
                select: { bin_range_id: true },
              });
        const referencedSet = new Set(referencedRows.map(r => r.bin_range_id));

        type BinRangeInput = (typeof bin_ranges)[number];
        const withIds = bin_ranges.filter(
          (br): br is BinRangeInput & { id: number } =>
            typeof br.id === 'number' && Number.isInteger(br.id) && br.id > 0,
        );
        const payloadIds = new Set(withIds.map(br => br.id));
        if (payloadIds.size !== withIds.length) {
          throw new Error('Duplicate BIN range ids in request');
        }
        for (const br of withIds) {
          if (!existingIds.has(br.id)) {
            throw new Error(`BIN range id ${br.id} does not belong to this bank`);
          }
        }

        for (const br of withIds) {
          await tx.bank_bin_ranges.update({
            where: { id: br.id },
            data: {
              name: br.name,
              bin_start: br.bin_start,
              bin_end: br.bin_end,
              is_deleted: false,
            },
          });
        }

        const withoutIds = bin_ranges.filter(br => br.id == null || br.id === undefined);
        for (const br of withoutIds) {
          await tx.bank_bin_ranges.create({
            data: {
              bank_id: id,
              name: br.name,
              bin_start: br.bin_start,
              bin_end: br.bin_end,
              is_deleted: false,
            },
          });
        }

        for (const row of existingRows) {
          if (payloadIds.has(row.id)) continue;
          if (referencedSet.has(row.id)) {
            await tx.bank_bin_ranges.update({
              where: { id: row.id },
              data: { is_deleted: true },
            });
          } else {
            await tx.bank_bin_ranges.delete({ where: { id: row.id } });
          }
        }
      });
    }

    // Ensure networks by names
    let networkIds = [...card_network_ids];
    if (card_network_names && card_network_names.length) {
      for (const netName of card_network_names) {
        const existingNet = await prisma.card_networks.findFirst({ where: { name: netName } });
        const network =
          existingNet || (await prisma.card_networks.create({ data: { name: netName } }));
        networkIds.push(network.id);
      }
      networkIds = Array.from(new Set(networkIds));
    }

    if (card_network_ids || card_network_names) {
      await prisma.bank_card_networks.deleteMany({ where: { bank_id: id } });
      if (networkIds.length) {
        await prisma.bank_card_networks.createMany({
          data: networkIds.map(cid => ({ bank_id: id, card_network_id: cid })),
        });
      }
    }

    return this.getBankById(id);
  }

  async deleteBank(id: number) {
    const existing = await prisma.bank.findFirst({ where: { id, is_deleted: false } });
    if (!existing) throw new Error('Bank not found');
    await prisma.bank.update({ where: { id }, data: { is_deleted: true, is_active: false } });
    return { id, deleted: true };
  }
}
