import { prisma } from '@/config/prisma';
import {
  UpdateTerminalPayload,
} from './terminal.types';
import { DeviceStatus } from '@prisma/client';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isSubLocationUser, isLocationUser } from '@/utils/commonFunctions';

export class TerminalService {
  async getAllTerminals(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'location_id', field: 'location_id', type: 'number' },
        { key: 'sub_location_id', field: 'sub_location_id', type: 'number' },
        { key: 'terminal_type', field: 'terminal_type', type: 'string' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'terminal_type', field: 'terminal_type' },
        { key: 'is_active', field: 'is_active' },
        { key: 'status', field: 'status' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.terminal,
    });

    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    const { business_unit, location, sub_location } = user.data_scope;

    const where = {
      ...queryWhere,
      is_deleted: false,
      ...(isBusinessUnitUser(user.data_scope)
        ? {
          OR: [
            { business_unit_id: { in: business_unit } },
            { business_unit_id: null },
          ],
        }
        : {}),
      ...(isLocationUser(user.data_scope) ? { location_id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { sub_location_id: { in: sub_location } } : {}),
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;

    const queryArgs: any = {
      skip,
      take,
      where,
      orderBy,
    };

    if (isLimited) {
      queryArgs.select = {
        id: true,
        name: true,
        code: true,
        terminal_type: true,
        is_active: true,
      };
    }

    const [terminals, total] = await Promise.all([
      prisma.terminal.findMany(queryArgs),
      prisma.terminal.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Terminals',
        key: 'terminals',
        showSearch: true,
        showAdd: false,
        addType: 'page',
        showDateRangeFilter: true,
        showRefresh: true,
        is_all_records: true,
        filterBy: [
          {
            key: 'terminal_type',
            label: 'Terminal Type',
            type: 'select',
            options: [
              { label: 'POS', value: 'POS' },
              { label: 'KIOSK', value: 'KIOSK' },
            ],
          },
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
          width: 120,
          sortable: true,
        },
        {
          key: 'terminal_type',
          title: 'Type',
          type: 'badge',
          width: 100,
          sortable: true,
        },
        {
          key: 'ip_address',
          title: 'IP Address',
          type: 'text',
          width: 120,
          sortable: false,
        },
        // {
        //   key: 'mac_address',
        //   title: 'MAC Address',
        //   type: 'text',
        //   width: 150,
        //   sortable: false,
        // },
        {
          key: 'status',
          title: 'Status',
          type: 'badge',
          width: 100,
          sortable: true,
        },
        // {
        //   key: 'is_active',
        //   title: 'Active',
        //   type: 'boolean',
        //   width: 80,
        //   sortable: true,
        // },
      ],
      data: terminals,
    };

    return { terminals: dataToSend, total };
  }

  async getTerminalById(id: number) {
    const terminalData = await prisma.terminal.findFirst({
      where: { id, is_deleted: false },
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        location: {
          select: {
            id: true,
            name: true,
          },
        },
        sub_location: {
          select: {
            id: true,
            name: true,
          },
        },
        user: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            email: true,
          },
        },
        terminalDevices: {
          where: {
            is_deleted: false
          }
        },
      },
    });

    if (!terminalData) {
      throw new Error('Terminal was not found');
    }

    return terminalData;
  }

  async updateTerminal(id: number, payload: UpdateTerminalPayload) {
    const { terminal_devices, ...restPayload } = payload;

    const existingTerminal = await prisma.terminal.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTerminal) {
      throw new Error('Terminal was not found');
    }

    const updatedTerminal = await prisma.$transaction(async (tx) => {
      const updateData: any = {};

      if (restPayload.status) {
        const isApproving = restPayload.status === 'APPROVED';

        if (isApproving && !restPayload.business_unit_id && !existingTerminal.business_unit_id) {
          throw new Error('A business unit is required to approve a terminal');
        }

        updateData.status = restPayload.status as any;
      }

      Object.keys(restPayload).forEach(key => {
        const val = (restPayload as any)[key];
        if (val !== undefined) {
          if (key === 'terminal_type') {
            updateData[key] = val as any;
          } else {
            updateData[key] = val;
          }
        }
      });

      // Update terminal
      const updated = await tx.terminal.update({
        where: { id },
        data: updateData,
      });

      // Handle terminal devices if provided
      if (terminal_devices && terminal_devices.length > 0) {
        const existingDevices = await tx.terminal_device.findMany({
          where: { terminal_id: id },
          select: { id: true },
        });

        const existingIds = existingDevices.map(d => d.id);
        const payloadIds = terminal_devices
          .filter(d => d.id !== undefined && d.id !== null)
          .map(d => d.id as number);

        // Delete devices not in payload
        const toDeleteIds = existingIds.filter(eid => !payloadIds.includes(eid));
        if (toDeleteIds.length > 0) {
          await tx.terminal_device.updateMany({
            where: { id: { in: toDeleteIds } },
            data: { is_deleted: true },
          });
        }

        // Upsert devices
        for (const device of terminal_devices) {
          const deviceData = {
            terminal_id: id,
            device_id: device.device_id!,
            device_code: device.device_code!,
            serial_number: device.serial_number,
            ip_address: device.ip_address,
            mac_address: device.mac_address,
            firmware_version: device.firmware_version,
            driver_version: device.driver_version,
            status: (device.status as DeviceStatus) || DeviceStatus.ACTIVE,
            installation_date: device.installation_date ? new Date(device.installation_date) : null,
            purchase_date: device.purchase_date ? new Date(device.purchase_date) : null,
            warranty_expiry: device.warranty_expiry ? new Date(device.warranty_expiry) : null,
            sdk: device.sdk,
          };

          if (device.id && existingIds.includes(device.id)) {
            await tx.terminal_device.update({
              where: { id: device.id },
              data: deviceData,
            });
          } else {
            await tx.terminal_device.create({
              data: deviceData,
            });
          }
        }
      }

      // If terminal is being deactivated, mark linked devices as INACTIVE
      if (restPayload.is_active === false) {
        await tx.terminal_device.updateMany({
          where: { terminal_id: id },
          data: { status: DeviceStatus.INACTIVE },
        });
      }

      return updated;
    });

    return updatedTerminal;
  }

  async deleteTerminal(id: number) {
    const existingTerminal = await prisma.terminal.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingTerminal) {
      throw new Error('Terminal was not found');
    }

    // Mark linked devices as INACTIVE
    await prisma.terminal_device.updateMany({
      where: { terminal_id: id },
      data: { status: DeviceStatus.INACTIVE },
    });

    const deletedTerminal = await prisma.terminal.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    return deletedTerminal;
  }

  async deleteTerminalBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    // Mark linked devices as INACTIVE
    await prisma.terminal_device.updateMany({
      where: { terminal_id: { in: ids } },
      data: { status: DeviceStatus.INACTIVE },
    });

    const result = await prisma.terminal.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      data: { is_deleted: true, is_active: false },
    });

    return { count: result.count };
  }

  async getLastActiveTime(terminal_id: number) {
    const lastActiveTime = await prisma.terminal.findFirst({
      where: { id: terminal_id },
      select: {
        is_alive_at: true,
      },
    });

    if (!lastActiveTime) {
      throw new Error('Terminal was not found');
    }

    return {
      lastActiveTime: lastActiveTime.is_alive_at,
    };
  }
}
