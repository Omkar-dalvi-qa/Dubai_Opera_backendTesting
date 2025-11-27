import { prisma } from '../../../config/prisma';
import { CreateDeviceTypePayload, UpdateDeviceTypePayload } from './device-type.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class DeviceTypeService {
    async getAllDeviceTypes(query: any) {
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
            modelWhereType: prisma.device_type,
        });

        const isLimited = query.is_limited === 'true' || query.is_limited === true;
        const selectFields = isLimited
            ? {
                id: true,
                name: true,
                code: true,
            }
            : undefined;

        const [deviceTypes, total] = await Promise.all([
            prisma.device_type.findMany({
                skip,
                take,
                where,
                orderBy,
                select: selectFields,
            }),
            prisma.device_type.count({ where }),
        ]);

        const dataToSend = {
            pageHeader: {
                title: 'Device Types',
                key: 'device_types',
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
                ],
            },
            tableHeader: [
                {
                    key: 'name',
                    title: 'Name',
                    type: 'text',
                    width: 250,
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
                    key: 'is_active',
                    title: 'Active',
                    type: 'boolean',
                    width: 100,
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
            data: deviceTypes,
        };

        return { deviceTypes: dataToSend, total };
    }

    async getDeviceTypeById(id: string) {
        let deviceType = {};
        if (id !== 'new') {
            const deviceTypeData = await prisma.device_type.findFirst({
                where: { id, is_deleted: false },
            });

            if (!deviceTypeData) {
                throw new Error('Device type not found');
            }

            deviceType = {
                name: deviceTypeData.name,
                code: deviceTypeData.code,
                is_active: deviceTypeData.is_active,
                created_at: deviceTypeData.created_at,
                updated_at: deviceTypeData.updated_at,
            };
        }

        return deviceType;
    }

    async createDeviceType(payload: CreateDeviceTypePayload) {
        const { name, code, is_active } = payload;

        // Check for existing device type with same name
        const existingByName = await prisma.device_type.findFirst({
            where: {
                name,
                is_deleted: false,
            },
        });

        if (existingByName) {
            throw new Error('Device type with this name already exists');
        }

        // Check for existing device type with same code
        const existingByCode = await prisma.device_type.findFirst({
            where: {
                code,
                is_deleted: false,
            },
        });

        if (existingByCode) {
            throw new Error('Device type with this code already exists');
        }

        const newDeviceType = await prisma.device_type.create({
            data: {
                name,
                code,
                is_active: is_active ?? true,
                is_deleted: false,
            },
        });

        return newDeviceType;
    }

    async updateDeviceType(id: string, payload: UpdateDeviceTypePayload) {
        const { name, code, is_active } = payload;

        const existingDeviceType = await prisma.device_type.findFirst({
            where: {
                id,
                is_deleted: false,
            },
        });

        if (!existingDeviceType) {
            throw new Error('Device type not found');
        }

        // Check for duplicate name
        if (name && name !== existingDeviceType.name) {
            const duplicateName = await prisma.device_type.findFirst({
                where: {
                    id: { not: id },
                    name,
                    is_deleted: false,
                },
            });

            if (duplicateName) {
                throw new Error('Device type with the same name already exists');
            }
        }

        // Check for duplicate code
        if (code && code !== existingDeviceType.code) {
            const duplicateCode = await prisma.device_type.findFirst({
                where: {
                    id: { not: id },
                    code,
                    is_deleted: false,
                },
            });

            if (duplicateCode) {
                throw new Error('Device type with the same code already exists');
            }
        }

        const updateData: any = {};

        if (name !== undefined) {
            updateData.name = name;
        }

        if (code !== undefined) {
            updateData.code = code;
        }

        if (is_active !== undefined) {
            updateData.is_active = is_active;
        }

        const updatedDeviceType = await prisma.device_type.update({
            where: { id },
            data: updateData,
        });

        const { is_deleted, ...deviceTypeResponse } = updatedDeviceType;

        return deviceTypeResponse;
    }

    async deleteDeviceType(id: string) {
        const existingDeviceType = await prisma.device_type.findFirst({
            where: { id, is_deleted: false },
        });

        if (!existingDeviceType) {
            throw new Error('Device type not found');
        }

        const deletedDeviceType = await prisma.device_type.update({
            where: { id },
            data: { is_deleted: true, is_active: false },
        });

        const { is_deleted, ...deviceTypeResponse } = deletedDeviceType;

        return deviceTypeResponse;
    }
}
