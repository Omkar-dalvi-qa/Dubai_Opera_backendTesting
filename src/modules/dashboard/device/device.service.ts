import { prisma } from '../../../config/prisma';
import { CreateDevicePayload, UpdateDevicePayload } from './device.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class DeviceService {
  async getAllDevices(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const organization = user?.data_scope.organization;
    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'name' },
        { field: 'device_code' },
        { field: 'manufacturer' },
        { field: 'model' },
      ],
      filterFields: [
        { key: 'device_category', field: 'device_category', type: 'string' },
        { key: 'device_type', field: 'device_type', type: 'string' },
        { key: 'connection_type', field: 'connection_type', type: 'string' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'is_portable', field: 'is_portable', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },

      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'device_code', field: 'device_code' },
        { key: 'manufacturer', field: 'manufacturer' },
        { key: 'model', field: 'model' },
        { key: 'device_category', field: 'device_category' },
        { key: 'device_type', field: 'device_type' },
        { key: 'is_active', field: 'is_active' },
        { key: 'is_portable', field: 'is_portable' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.device,
    });
    
    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    // Always filter by organization_id and is_deleted = false
    const where = {
      ...queryWhere,
      organization_id: organization,
      is_deleted: false,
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
        device_code: true,
        device_category: true,
        device_type: true,
      };
    } else {
      queryArgs.include = {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      };
    }

    const [devices, total] = await Promise.all([
      prisma.device.findMany(queryArgs),
      prisma.device.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Devices',
        key: 'devices',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: true,
        is_all_records: true,
        filterBy: [
          {
            key: 'device_category',
            label: 'Device Category',
            type: 'select',
            options: [
              { label: 'Input', value: 'INPUT' },
              { label: 'Output', value: 'OUTPUT' },
              { label: 'Payment', value: 'PAYMENT' },
              { label: 'Cash', value: 'CASH' },
              { label: 'Security', value: 'SECURITY' },
              { label: 'Display', value: 'DISPLAY' },
              { label: 'Other', value: 'OTHER' },
            ],
          },
          {
            key: 'device_type',
            label: 'Device Type',
            type: 'select',
            options: [
              { label: 'Barcode Scanner', value: 'BARCODE_SCANNER' },
              { label: 'QR Scanner', value: 'QR_SCANNER' },
              { label: 'RFID Reader', value: 'RFID_READER' },
              { label: 'MSR Reader', value: 'MSR_READER' },
              { label: 'Receipt Printer', value: 'RECEIPT_PRINTER' },
              { label: 'Ticket Printer', value: 'TICKET_PRINTER' },
              { label: 'Cash Drawer', value: 'CASH_DRAWER' },
              { label: 'Payment Terminal', value: 'PAYMENT_TERMINAL' },
              { label: 'PIN Pad', value: 'PIN_PAD' },
              { label: 'NFC Reader', value: 'NFC_READER' },
              { label: 'Customer Display', value: 'CUSTOMER_DISPLAY' },
              { label: 'Other', value: 'OTHER' },
            ],
          },
          {
            key: 'connection_type',
            label: 'Connection Type',
            type: 'select',
            options: [
              { label: 'USB', value: 'USB' },
              { label: 'Serial', value: 'SERIAL' },
              { label: 'Ethernet', value: 'ETHERNET' },
              { label: 'Bluetooth', value: 'BLUETOOTH' },
              { label: 'WiFi', value: 'WIFI' },
              { label: 'RJ11', value: 'RJ11' },
              { label: 'RJ12', value: 'RJ12' },
              { label: 'HDMI', value: 'HDMI' },
              { label: 'Display Port', value: 'DISPLAY_PORT' },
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
          {
            key: 'is_portable',
            label: 'Portable',
            type: 'boolean',
            options: [
              { label: 'Portable', value: true },
              { label: 'Fixed', value: false },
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
          key: 'manufacturer',
          title: 'Manufacturer',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'model',
          title: 'Model',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'device_category',
          title: 'Category',
          type: 'badge',
          width: 120,
          sortable: true,
        },
        {
          key: 'device_type',
          title: 'Type',
          type: 'badge',
          width: 150,
          sortable: true,
        },
        {
          key: 'connection_type',
          title: 'Connection',
          type: 'badge',
          width: 120,
          sortable: false,
        },
        {
          key: 'is_portable',
          title: 'Portable',
          type: 'boolean',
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
      data: devices,
    };

    return { devices: dataToSend, total };
  }

  async getDeviceById(id: number, user: AuthenticatedRequest['user']) {
    const organization = user?.data_scope.organization;
    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const deviceData = await prisma.device.findFirst({
      where: {
        id,
        organization_id: organization,
        is_deleted: false,
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!deviceData) {
      throw new Error('Device not found');
    }

    // Return device data with all fields (device_code may exist in DB even if not in schema)
    return deviceData;
  }

  async createDevice(payload: CreateDevicePayload, user: AuthenticatedRequest['user']) {
    const organization = user?.data_scope.organization;
    if (!organization) {
      throw new Error('Organization ID is required');
    }

    const {
      device_category,
      device_type,
      connection_type,
      manufacturer,
      model,
      name,
      description,
      is_portable,
      specifications,
      is_active,
    } = payload;

    // Check if manufacturer + model combination is unique (considering is_deleted)
    const existingByManufacturerModel = await prisma.device.findFirst({
      where: {
        manufacturer,
        model,
        is_deleted: false,
      },
    });

    if (existingByManufacturerModel) {
      throw new Error('Device with this manufacturer and model combination already exists');
    }

    const newDevice = await prisma.device.create({
      data: {
        organization_id: organization,
        device_category: device_category as any,
        device_type: device_type as any,
        connection_type: connection_type as any,
        manufacturer,
        model,
        name,
        description: description || null,
        is_portable: is_portable ?? false,
        specifications: specifications || null,
        is_active: is_active ?? true,
        is_deleted: false,
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return newDevice;
  }

  async updateDevice(id: number, payload: UpdateDevicePayload, user: AuthenticatedRequest['user']) {
    const organization = user?.data_scope.organization;
    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const existingDevice = await prisma.device.findFirst({
      where: {
        id,
        organization_id: organization,
        is_deleted: false,
      },
    });

    if (!existingDevice) {
      throw new Error('Device not found');
    }

    // Check for duplicate manufacturer + model combination
    if (
      (payload.manufacturer && payload.manufacturer !== existingDevice.manufacturer) ||
      (payload.model && payload.model !== existingDevice.model)
    ) {
      const manufacturer = payload.manufacturer || existingDevice.manufacturer;
      const model = payload.model || existingDevice.model;

      const duplicateManufacturerModel = await prisma.device.findFirst({
        where: {
          id: { not: id },
          manufacturer,
          model,
          is_deleted: false,
        },
      });

      if (duplicateManufacturerModel) {
        throw new Error('Device with this manufacturer and model combination already exists');
      }
    }

    const updateData: any = {};

    Object.keys(payload).forEach(key => {
      if (payload[key as keyof UpdateDevicePayload] !== undefined) {
        if (key === 'device_category' || key === 'device_type' || key === 'connection_type') {
          updateData[key] = payload[key as keyof UpdateDevicePayload] as any;
        } else {
          updateData[key] = payload[key as keyof UpdateDevicePayload];
        }
      }
    });

    const updatedDevice = await prisma.device.update({
      where: { id },
      data: updateData,
      
    });

    return updatedDevice;
  }

  async deleteDevice(id: number, user: AuthenticatedRequest['user']) {
    const organization = user?.data_scope.organization;
    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const existingDevice = await prisma.device.findFirst({
      where: {
        id,
        organization_id: organization,
        is_deleted: false,
      },
    });

    if (!existingDevice) {
      throw new Error('Device not found');
    }

    // Check if device is being used by any terminals
    const terminalDevicesCount = await prisma.terminal_device.count({
      where: {
        device_id: id,
      },
    });

    if (terminalDevicesCount > 0) {
      throw new Error('Cannot delete device that is assigned to terminals');
    }

    const deletedDevice = await prisma.device.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...deviceResponse } = deletedDevice;

    return deviceResponse;
  }

  async deleteDeviceBulk(ids: number[], user: AuthenticatedRequest['user']) {
    const organization = user?.data_scope.organization;
    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }
    if (!ids.length) {
      return { count: 0 };
    }

    // Find devices that belong to org, are not deleted, and are not assigned to any terminal
    const devices = await prisma.device.findMany({
      where: {
        id: { in: ids },
        organization_id: organization,
        is_deleted: false,
      },
      select: { id: true },
    });

    const deviceIds = devices.map((d) => d.id);
    const inUseIds = new Set<number>();

    for (const deviceId of deviceIds) {
      const count = await prisma.terminal_device.count({
        where: { device_id: deviceId },
      });
      if (count > 0) {
        inUseIds.add(deviceId);
      }
    }

    const safeToDeleteIds = deviceIds.filter((id) => !inUseIds.has(id));

    if (safeToDeleteIds.length === 0) {
      return { count: 0 };
    }

    const result = await prisma.device.updateMany({
      where: {
        id: { in: safeToDeleteIds },
        organization_id: organization,
        is_deleted: false,
      },
      data: { is_deleted: true, is_active: false },
    });

    return { count: result.count };
  }
}
