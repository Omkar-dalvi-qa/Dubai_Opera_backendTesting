import { prisma } from '../../../config/prisma';
import {
  UpdateTerminalPayload,
  CreateTerminalDevicePayload,
  UpdateTerminalDevicePayload,
  CreateTerminalCommandPayload,
  UpdateTerminalCommandPayload,
} from './terminal.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isSubLocationUser, isLocationUser } from '@/utils/commonFunctions';

export class TerminalService {
  // ============================================
  // TERMINAL CRUD OPERATIONS
  // ============================================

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
    } else {
      queryArgs.include = {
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
            label: 'Active',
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
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 80,
          sortable: true,
        },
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
      },
    });

    if (!terminalData) {
      throw new Error('Terminal not found');
    }

    return terminalData;
  }

  // async createTerminal(payload: CreateTerminalPayload) {
  //   const {
  //     business_unit_id,
  //     location_id,
  //     sub_location_id,
  //     user_id,
  //     name,
  //     code,
  //     terminal_type,
  //     ip_address,
  //     mac_address,
  //     is_active,
  //   } = payload;

  //   // Check if code is unique (if provided)
  //   if (code) {
  //     const existingByCode = await prisma.terminal.findFirst({
  //       where: {
  //         code,
  //         is_deleted: false,
  //       },
  //     });

  //     if (existingByCode) {
  //       throw new Error('Terminal with this code already exists');
  //     }
  //   }

  //   const newTerminal = await prisma.terminal.create({
  //     data: {
  //       business_unit_id: business_unit_id || null,
  //       location_id: location_id || null,
  //       sub_location_id: sub_location_id || null,
  //       user_id: user_id || null,
  //       name,
  //       code: code || null,
  //       terminal_type: terminal_type as any,
  //       ip_address: ip_address || null,
  //       mac_address: mac_address || null,
  //       is_active: is_active ?? true,
  //       is_deleted: false,
  //     },
  //     include: {
  //       business_unit: {
  //         select: {
  //           id: true,
  //           name: true,
  //         },
  //       },
  //       location: {
  //         select: {
  //           id: true,
  //           name: true,
  //         },
  //       },
  //       sub_location: {
  //         select: {
  //           id: true,
  //           name: true,
  //         },
  //       },
  //     },
  //   });

  //   return newTerminal;
  // }

  async updateTerminal(id: number, payload: UpdateTerminalPayload) {
    const existingTerminal = await prisma.terminal.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTerminal) {
      throw new Error('Terminal not found');
    }

    const updateData: any = {};

    if (payload.status) {
      const isApproving = payload.status === 'APPROVED';

      if (isApproving && !payload.business_unit_id) {
        throw new Error('Business unit is required to approve a terminal');
      }

      updateData.status = payload.status as any;
    }

    console.log('payload===>', updateData);

    Object.keys(payload).forEach(key => {
      if (payload[key as keyof UpdateTerminalPayload] !== undefined) {
        if (key === 'terminal_type') {
          updateData[key] = payload[key as keyof UpdateTerminalPayload] as any;
        } else {
          updateData[key] = payload[key as keyof UpdateTerminalPayload];
        }
      }
    });

    console.log('updateData', updateData);

    const updatedTerminal = await prisma.terminal.update({
      where: { id },
      data: updateData,
    });

    return updatedTerminal;
  }

  async deleteTerminal(id: number) {
    const existingTerminal = await prisma.terminal.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingTerminal) {
      throw new Error('Terminal not found');
    }

    const deletedTerminal = await prisma.terminal.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    return deletedTerminal;
  }

  // ============================================
  // TERMINAL DEVICE CRUD OPERATIONS
  // ============================================

  async getAllTerminalDevices(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'device_code' }, { field: 'serial_number' }],
      filterFields: [
        { key: 'terminal_id', field: 'terminal_id', type: 'number' },
        { key: 'device_id', field: 'device_id', type: 'number' },
        { key: 'status', field: 'status', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'device_code', field: 'device_code' },
        { key: 'status', field: 'status' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.terminal_device,
    });

    const where = {
      ...queryWhere,
    };

    const isAll = query.is_all === 'true';

    const queryArgs: any = {
      skip: isAll ? undefined : skip,
      take: isAll ? undefined : take,
      where,
      orderBy,
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        device: {
          select: {
            id: true,
            name: true,
            manufacturer: true,
            model: true,
            device_category: true,
            device_type: true,
          },
        },
      },
    };

    const [terminalDevices, total] = await Promise.all([
      prisma.terminal_device.findMany(queryArgs),
      prisma.terminal_device.count({ where }),
    ]);

    return { terminalDevices, total };
  }

  async getTerminalDeviceById(id: number) {
    const terminalDevice = await prisma.terminal_device.findFirst({
      where: { id },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        device: {
          select: {
            id: true,
            name: true,
            manufacturer: true,
            model: true,
            device_category: true,
            device_type: true,
            connection_type: true,
          },
        },
      },
    });

    if (!terminalDevice) {
      throw new Error('Terminal device not found');
    }

    return terminalDevice;
  }

  async createTerminalDevice(payload: CreateTerminalDevicePayload) {
    const {
      terminal_id,
      device_id,
      device_code,
      serial_number,
      ip_address,
      mac_address,
      firmware_version,
      driver_version,
      status,
      installation_date,
      purchase_date,
      warranty_expiry,
    } = payload;

    // Verify terminal exists
    const terminal = await prisma.terminal.findFirst({
      where: {
        id: terminal_id,
        is_deleted: false,
      },
    });

    if (!terminal) {
      throw new Error('Terminal not found');
    }

    // Verify device exists
    const device = await prisma.device.findFirst({
      where: {
        id: device_id,
        is_deleted: false,
      },
    });

    if (!device) {
      throw new Error('Device not found');
    }

    // Check if device_code is unique
    const existingByCode = await prisma.terminal_device.findFirst({
      where: {
        device_code,
      },
    });

    if (existingByCode) {
      throw new Error('Terminal device with this code already exists');
    }

    // Check if serial_number is unique (if provided)
    if (serial_number) {
      const existingBySerial = await prisma.terminal_device.findFirst({
        where: {
          serial_number,
        },
      });

      if (existingBySerial) {
        throw new Error('Terminal device with this serial number already exists');
      }
    }

    const newTerminalDevice = await prisma.terminal_device.create({
      data: {
        terminal_id,
        device_id,
        device_code,
        serial_number: serial_number || null,
        ip_address: ip_address || null,
        mac_address: mac_address || null,
        firmware_version: firmware_version || null,
        driver_version: driver_version || null,
        status: (status as any) || 'ACTIVE',
        installation_date: installation_date || null,
        purchase_date: purchase_date || null,
        warranty_expiry: warranty_expiry || null,
      },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        device: {
          select: {
            id: true,
            name: true,
            manufacturer: true,
            model: true,
          },
        },
      },
    });

    return newTerminalDevice;
  }

  async updateTerminalDevice(id: number, payload: UpdateTerminalDevicePayload) {
    const existingTerminalDevice = await prisma.terminal_device.findFirst({
      where: { id },
    });

    if (!existingTerminalDevice) {
      throw new Error('Terminal device not found');
    }

    // Check for duplicate device_code
    if (payload.device_code && payload.device_code !== existingTerminalDevice.device_code) {
      const duplicateCode = await prisma.terminal_device.findFirst({
        where: {
          id: { not: id },
          device_code: payload.device_code,
        },
      });

      if (duplicateCode) {
        throw new Error('Terminal device with the same code already exists');
      }
    }

    // Check for duplicate serial_number
    if (payload.serial_number && payload.serial_number !== existingTerminalDevice.serial_number) {
      const duplicateSerial = await prisma.terminal_device.findFirst({
        where: {
          id: { not: id },
          serial_number: payload.serial_number,
        },
      });

      if (duplicateSerial) {
        throw new Error('Terminal device with the same serial number already exists');
      }
    }

    // Verify device exists if device_id is being updated
    if (payload.device_id) {
      const device = await prisma.device.findFirst({
        where: {
          id: payload.device_id,
          is_deleted: false,
        },
      });

      if (!device) {
        throw new Error('Device not found');
      }
    }

    const updateData: any = {};

    Object.keys(payload).forEach(key => {
      if (payload[key as keyof UpdateTerminalDevicePayload] !== undefined) {
        if (key === 'status') {
          updateData[key] = payload[key as keyof UpdateTerminalDevicePayload] as any;
        } else {
          updateData[key] = payload[key as keyof UpdateTerminalDevicePayload];
        }
      }
    });

    const updatedTerminalDevice = await prisma.terminal_device.update({
      where: { id },
      data: updateData,
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        device: {
          select: {
            id: true,
            name: true,
            manufacturer: true,
            model: true,
          },
        },
      },
    });

    return updatedTerminalDevice;
  }

  async deleteTerminalDevice(id: number) {
    const existingTerminalDevice = await prisma.terminal_device.findFirst({
      where: { id },
    });

    if (!existingTerminalDevice) {
      throw new Error('Terminal device not found');
    }

    await prisma.terminal_device.delete({
      where: { id },
    });

    return { success: true, message: 'Terminal device deleted successfully' };
  }

  // ============================================
  // TERMINAL COMMAND CRUD OPERATIONS
  // ============================================

  async getAllTerminalCommands(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      filterFields: [
        { key: 'terminal_id', field: 'terminal_id', type: 'number' },
        { key: 'command_type', field: 'command_type', type: 'string' },
        { key: 'status', field: 'status', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'logged_at', field: 'logged_at' },
        { key: 'status', field: 'status' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.terminal_commands,
    });

    const where = {
      ...queryWhere,
    };

    const isAll = query.is_all === 'true';

    const queryArgs: any = {
      skip: isAll ? undefined : skip,
      take: isAll ? undefined : take,
      where,
      orderBy,
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    };

    const [terminalCommands, total] = await Promise.all([
      prisma.terminal_commands.findMany(queryArgs),
      prisma.terminal_commands.count({ where }),
    ]);

    return { terminalCommands, total };
  }

  async getTerminalCommandById(id: number) {
    const terminalCommand = await prisma.terminal_commands.findFirst({
      where: { id },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    if (!terminalCommand) {
      throw new Error('Terminal command not found');
    }

    return terminalCommand;
  }

  async createTerminalCommand(payload: CreateTerminalCommandPayload) {
    const { terminal_id, command_type, command_payload, status } = payload;

    // Verify terminal exists
    const terminal = await prisma.terminal.findFirst({
      where: {
        id: terminal_id,
        is_deleted: false,
      },
    });

    if (!terminal) {
      throw new Error('Terminal not found');
    }

    const newTerminalCommand = await prisma.terminal_commands.create({
      data: {
        terminal_id,
        command_type: command_type as any,
        command_payload: command_payload || null,
        status: (status as any) || 'PENDING',
        logged_at: new Date(),
      },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    return newTerminalCommand;
  }

  async updateTerminalCommand(id: number, payload: UpdateTerminalCommandPayload) {
    const existingTerminalCommand = await prisma.terminal_commands.findFirst({
      where: { id },
    });

    if (!existingTerminalCommand) {
      throw new Error('Terminal command not found');
    }

    const updateData: any = {};

    Object.keys(payload).forEach(key => {
      if (payload[key as keyof UpdateTerminalCommandPayload] !== undefined) {
        if (key === 'command_type' || key === 'status') {
          updateData[key] = payload[key as keyof UpdateTerminalCommandPayload] as any;
        } else {
          updateData[key] = payload[key as keyof UpdateTerminalCommandPayload];
        }
      }
    });

    const updatedTerminalCommand = await prisma.terminal_commands.update({
      where: { id },
      data: updateData,
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    return updatedTerminalCommand;
  }

  async deleteTerminalCommand(id: number) {
    const existingTerminalCommand = await prisma.terminal_commands.findFirst({
      where: { id },
    });

    if (!existingTerminalCommand) {
      throw new Error('Terminal command not found');
    }

    await prisma.terminal_commands.delete({
      where: { id },
    });

    return { success: true, message: 'Terminal command deleted successfully' };
  }
}
