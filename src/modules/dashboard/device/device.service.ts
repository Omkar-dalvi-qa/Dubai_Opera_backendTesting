import { prisma } from '../../../config/prisma';
import { CreateDevicePayload, UpdateDevicePayload } from './device.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class DeviceService {
    async getAllDevices(query: any) {
        const { skip, take } = getPaginationOptions(query, 10);

        const { where, orderBy } = buildPrismaQuery({
            query,
            searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'vendor' }, { field: 'model_number' }],
            filterFields: [
                { key: 'is_active', field: 'is_active', type: 'boolean' },
                { key: 'device_type_id', field: 'device_type_id', type: 'string' },
                { key: 'supports_print', field: 'supports_print', type: 'boolean' },
                { key: 'supports_scan', field: 'supports_scan', type: 'boolean' },
                { key: 'created_at_min', field: 'created_at', type: 'date' },
                { key: 'created_at_max', field: 'created_at', type: 'date' },
            ],
            sortFields: [
                { key: 'created_at', field: 'created_at' },
                { key: 'updated_at', field: 'updated_at' },
                { key: 'name', field: 'name' },
                { key: 'code', field: 'code' },
                { key: 'is_active', field: 'is_active' },
                { key: 'vendor', field: 'vendor' },
                { key: 'model_number', field: 'model_number' },
            ],
            defaultSort: { key: 'created_at', sortOrder: 'desc' },
            modelWhereType: prisma.device,
        });

        const isLimited = query.is_limited === 'true' || query.is_limited === true;
        const selectFields = isLimited
            ? {
                id: true,
                name: true,
                code: true,
                vendor: true,
                model_number: true,
            }
            : {
                id: true,
                name: true,
                code: true,
                device_type_id: true,
                vendor: true,
                model_number: true,
                supports_print: true,
                supports_scan: true,
                paper_width_mm: true,
                dpi: true,
                color_supported: true,
                scan_mode: true,
                max_scan_dpi: true,
                scan_color: true,
                config: true,
                is_active: true,
                created_at: true,
                updated_at: true,
                device_type: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
            };

        const [devices, total] = await Promise.all([
            prisma.device.findMany({
                skip,
                take,
                where,
                orderBy,
                select: selectFields,
            }),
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
                    {
                        key: 'supports_print',
                        label: 'Supports Print',
                        type: 'boolean',
                        options: [
                            {
                                label: 'Yes',
                                value: true,
                            },
                            {
                                label: 'No',
                                value: false,
                            },
                        ],
                    },
                    {
                        key: 'supports_scan',
                        label: 'Supports Scan',
                        type: 'boolean',
                        options: [
                            {
                                label: 'Yes',
                                value: true,
                            },
                            {
                                label: 'No',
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
                    width: 120,
                    sortable: true,
                },
                {
                    key: 'device_type.name',
                    title: 'Device Type',
                    type: 'text',
                    width: 150,
                    sortable: false,
                },
                {
                    key: 'vendor',
                    title: 'Vendor',
                    type: 'text',
                    width: 150,
                    sortable: true,
                },
                {
                    key: 'model_number',
                    title: 'Model',
                    type: 'text',
                    width: 150,
                    sortable: true,
                },
                {
                    key: 'supports_print',
                    title: 'Print',
                    type: 'boolean',
                    width: 80,
                    sortable: false,
                },
                {
                    key: 'supports_scan',
                    title: 'Scan',
                    type: 'boolean',
                    width: 80,
                    sortable: false,
                },
                {
                    key: 'is_active',
                    title: 'Active',
                    type: 'boolean',
                    width: 80,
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
            data: devices,
        };

        return { devices: dataToSend, total };
    }

    async getDeviceById(id: string) {
        let device = {};
        if (id !== 'new') {
            const deviceData = await prisma.device.findFirst({
                where: { id, is_deleted: false },
                include: {
                    device_type: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                        },
                    },
                },
            });

            if (!deviceData) {
                throw new Error('Device not found');
            }

            device = deviceData;
        }

        return device;
    }

    async createDevice(payload: CreateDevicePayload) {
        const {
            name,
            code,
            device_type_id,
            vendor,
            model_number,
            supports_print,
            supports_scan,
            paper_width_mm,
            dpi,
            color_supported,
            scan_mode,
            max_scan_dpi,
            scan_color,
            config,
            is_active,
        } = payload;

        // Verify device type exists
        const deviceType = await prisma.device_type.findFirst({
            where: { id: device_type_id, is_deleted: false },
        });

        if (!deviceType) {
            throw new Error('Device type not found');
        }

        // Check for existing device with same code
        const existingByCode = await prisma.device.findFirst({
            where: {
                code,
                is_deleted: false,
            },
        });

        if (existingByCode) {
            throw new Error('Device with this code already exists');
        }

        const newDevice = await prisma.device.create({
            data: {
                name: name || null,
                code,
                device_type_id,
                vendor: vendor || null,
                model_number: model_number || null,
                supports_print: supports_print ?? false,
                supports_scan: supports_scan ?? false,
                paper_width_mm: paper_width_mm ?? 80,
                dpi: dpi ?? 203,
                color_supported: color_supported ?? false,
                scan_mode: scan_mode || null,
                max_scan_dpi: max_scan_dpi || null,
                scan_color: scan_color ?? false,
                config: config || null,
                is_active: is_active ?? true,
                is_deleted: false,
            },
            include: {
                device_type: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
            },
        });

        return newDevice;
    }

    async updateDevice(id: string, payload: UpdateDevicePayload) {
        const existingDevice = await prisma.device.findFirst({
            where: {
                id,
                is_deleted: false,
            },
        });

        if (!existingDevice) {
            throw new Error('Device not found');
        }

        // Verify device type exists if being updated
        if (payload.device_type_id) {
            const deviceType = await prisma.device_type.findFirst({
                where: { id: payload.device_type_id, is_deleted: false },
            });

            if (!deviceType) {
                throw new Error('Device type not found');
            }
        }

        // Check for duplicate code
        if (payload.code && payload.code !== existingDevice.code) {
            const duplicateCode = await prisma.device.findFirst({
                where: {
                    id: { not: id },
                    code: payload.code,
                    is_deleted: false,
                },
            });

            if (duplicateCode) {
                throw new Error('Device with the same code already exists');
            }
        }

        const updateData: any = {};

        Object.keys(payload).forEach((key) => {
            if (payload[key as keyof UpdateDevicePayload] !== undefined) {
                updateData[key] = payload[key as keyof UpdateDevicePayload];
            }
        });

        const updatedDevice = await prisma.device.update({
            where: { id },
            data: updateData,
            include: {
                device_type: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
            },
        });

        const { is_deleted, ...deviceResponse } = updatedDevice;

        return deviceResponse;
    }

    async deleteDevice(id: string) {
        const existingDevice = await prisma.device.findFirst({
            where: { id, is_deleted: false },
        });

        if (!existingDevice) {
            throw new Error('Device not found');
        }

        const deletedDevice = await prisma.device.update({
            where: { id },
            data: { is_deleted: true, is_active: false },
            include: {
                device_type: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
            },
        });

        const { is_deleted, ...deviceResponse } = deletedDevice;

        return deviceResponse;
    }
}
