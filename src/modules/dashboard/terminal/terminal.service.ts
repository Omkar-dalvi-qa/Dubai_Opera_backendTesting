import { prisma } from '../../../config/prisma';
import { CreateTerminalPayload, UpdateTerminalPayload } from './terminal.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TerminalService {
    async getAllTerminals(query: any) {
        const { skip, take } = getPaginationOptions(query, 10);

        const { where, orderBy } = buildPrismaQuery({
            query,
            searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'serial_number' }],
            filterFields: [
                { key: 'sub_location_id', field: 'sub_location_id', type: 'string' },
                { key: 'status', field: 'status', type: 'string' },
                { key: 'is_active', field: 'is_active', type: 'boolean' },
                { key: 'created_at_min', field: 'created_at', type: 'date' },
                { key: 'created_at_max', field: 'created_at', type: 'date' },
            ],
            sortFields: [
                { key: 'created_at', field: 'created_at' },
                { key: 'updated_at', field: 'updated_at' },
                { key: 'name', field: 'name' },
                { key: 'code', field: 'code' },
                { key: 'status', field: 'status' },
                { key: 'is_active', field: 'is_active' },
            ],
            defaultSort: { key: 'created_at', sortOrder: 'desc' },
            modelWhereType: prisma.terminal,
        });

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
                status: true,
            };
        } else {
            queryArgs.include = {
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
                showAdd: true,
                addType: 'page',
                showDateRangeFilter: true,
                is_all_records: true,
                filterBy: [
                    {
                        key: 'status',
                        label: 'Status',
                        type: 'select',
                        options: [
                            { label: 'Active', value: 'ACTIVE' },
                            { label: 'Inactive', value: 'INACTIVE' },
                            { label: 'Maintenance', value: 'MAINTENANCE' },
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
                    key: 'serial_number',
                    title: 'Serial Number',
                    type: 'text',
                    width: 150,
                    sortable: false,
                },
                {
                    key: 'ip_address',
                    title: 'IP Address',
                    type: 'text',
                    width: 120,
                    sortable: false,
                },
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
                {
                    key: 'created_at',
                    title: 'Created At',
                    type: 'date',
                    width: 150,
                    sortable: true,
                },
            ],
            data: terminals,
        };

        return { terminals: dataToSend, total };
    }

    async getTerminalById(id: string) {
        let terminal = {};
        if (id !== 'new') {
            const terminalData = await prisma.terminal.findFirst({
                where: { id, is_deleted: false },
                include: {
                    sub_location: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                    terminalDevices: {
                        where: { is_deleted: false },
                        include: {
                            device_type: {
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
                                    code: true,
                                    vendor: true,
                                    model_number: true,
                                    supports_print: true,
                                    supports_scan: true,
                                    config: true,
                                },
                            },
                        },
                        orderBy: {
                            sort_order: 'asc',
                        },
                    },
                },
            });

            if (!terminalData) {
                throw new Error('Terminal not found');
            }

            terminal = terminalData;
        }

        return terminal;
    }

    async createTerminal(payload: CreateTerminalPayload) {
        const {
            sub_location_id,
            name,
            code,
            terminal_type,
            ip_address,
            mac_address,
            serial_number,
            status,
            api_key,
            configuration,
            is_active,
            devices,
        } = payload;

        // Check if code is unique (if provided)
        if (code) {
            const existingByCode = await prisma.terminal.findFirst({
                where: {
                    code,
                    is_deleted: false,
                },
            });

            if (existingByCode) {
                throw new Error('Terminal with this code already exists');
            }
        }

        // Check if serial_number is unique (if provided)
        if (serial_number) {
            const existingBySerial = await prisma.terminal.findFirst({
                where: {
                    serial_number,
                    is_deleted: false,
                },
            });

            if (existingBySerial) {
                throw new Error('Terminal with this serial number already exists');
            }
        }

        // Validate devices if provided
        if (devices && devices.length > 0) {
            // Verify all devices exist
            const deviceIds = [...new Set(devices.map((d) => d.device_id))];
            const existingDevices = await prisma.device.findMany({
                where: {
                    id: { in: deviceIds },
                    is_deleted: false,
                },
            });

            if (existingDevices.length !== deviceIds.length) {
                throw new Error('One or more devices not found');
            }

            // Verify all device types exist
            const deviceTypeIds = [...new Set(devices.map((d) => d.device_type_id))];
            const existingDeviceTypes = await prisma.device_type.findMany({
                where: {
                    id: { in: deviceTypeIds },
                    is_deleted: false,
                },
            });

            if (existingDeviceTypes.length !== deviceTypeIds.length) {
                throw new Error('One or more device types not found');
            }

            // Check for multiple primary devices of the same type
            const primaryDevicesByType = devices
                .filter((d) => d.is_primary)
                .reduce((acc, d) => {
                    acc[d.device_type_id] = (acc[d.device_type_id] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>);

            const duplicatePrimaries = Object.entries(primaryDevicesByType).filter(([_, count]) => count > 1);
            if (duplicatePrimaries.length > 0) {
                throw new Error('Cannot have multiple primary devices of the same type');
            }
        }

        // Create terminal with devices in a transaction
        const newTerminal = await prisma.terminal.create({
            data: {
                sub_location_id,
                name,
                code: code || null,
                terminal_type: terminal_type || null,
                ip_address: ip_address || null,
                mac_address: mac_address || null,
                serial_number: serial_number || null,
                status: status || 'ACTIVE',
                api_key: api_key || null,
                configuration: configuration || null,
                is_active: is_active ?? true,
                is_deleted: false,
                terminalDevices: devices
                    ? {
                        create: devices.map((device) => ({
                            device_id: device.device_id,
                            device_type_id: device.device_type_id,
                            is_primary: device.is_primary ?? false,
                            sort_order: device.sort_order ?? 0,
                            is_active: device.is_active ?? true,
                            is_deleted: false,
                        })),
                    }
                    : undefined,
            },
            include: {
                sub_location: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                terminalDevices: {
                    where: { is_deleted: false },
                    include: {
                        device_type: {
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
                                code: true,
                                vendor: true,
                                model_number: true,
                                supports_print: true,
                                supports_scan: true,
                                config: true,
                            },
                        },
                    },
                    orderBy: {
                        sort_order: 'asc',
                    },
                },
            },
        });

        return newTerminal;
    }

    async updateTerminal(id: string, payload: UpdateTerminalPayload) {
        const existingTerminal = await prisma.terminal.findFirst({
            where: {
                id,
                is_deleted: false,
            },
        });

        if (!existingTerminal) {
            throw new Error('Terminal not found');
        }

        // Check for duplicate code
        if (payload.code && payload.code !== existingTerminal.code) {
            const duplicateCode = await prisma.terminal.findFirst({
                where: {
                    id: { not: id },
                    code: payload.code,
                    is_deleted: false,
                },
            });

            if (duplicateCode) {
                throw new Error('Terminal with the same code already exists');
            }
        }

        // Check for duplicate serial_number
        if (payload.serial_number && payload.serial_number !== existingTerminal.serial_number) {
            const duplicateSerial = await prisma.terminal.findFirst({
                where: {
                    id: { not: id },
                    serial_number: payload.serial_number,
                    is_deleted: false,
                },
            });

            if (duplicateSerial) {
                throw new Error('Terminal with the same serial number already exists');
            }
        }

        // Handle devices if provided
        if (payload.devices) {
            const devicesToCreate = payload.devices.filter((d) => !d.id && !d._delete);
            const devicesToUpdate = payload.devices.filter((d) => d.id && !d._delete);
            const devicesToDelete = payload.devices.filter((d) => d.id && d._delete);

            // Verify all devices exist
            const deviceIds = [
                ...new Set(payload.devices.filter((d) => !d._delete).map((d) => d.device_id)),
            ];
            if (deviceIds.length > 0) {
                const existingDevices = await prisma.device.findMany({
                    where: {
                        id: { in: deviceIds },
                        is_deleted: false,
                    },
                });

                if (existingDevices.length !== deviceIds.length) {
                    throw new Error('One or more devices not found');
                }
            }

            // Verify all device types exist
            const deviceTypeIds = [
                ...new Set(payload.devices.filter((d) => !d._delete).map((d) => d.device_type_id)),
            ];
            if (deviceTypeIds.length > 0) {
                const existingDeviceTypes = await prisma.device_type.findMany({
                    where: {
                        id: { in: deviceTypeIds },
                        is_deleted: false,
                    },
                });

                if (existingDeviceTypes.length !== deviceTypeIds.length) {
                    throw new Error('One or more device types not found');
                }
            }

            // Check for multiple primary devices of the same type
            const primaryDevicesByType = payload.devices
                .filter((d) => d.is_primary && !d._delete)
                .reduce((acc, d) => {
                    acc[d.device_type_id] = (acc[d.device_type_id] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>);

            const duplicatePrimaries = Object.entries(primaryDevicesByType).filter(([_, count]) => count > 1);
            if (duplicatePrimaries.length > 0) {
                throw new Error('Cannot have multiple primary devices of the same type');
            }

            // Handle primary device logic: unset other primaries when setting a new one
            for (const device of payload.devices.filter((d) => d.is_primary && !d._delete)) {
                await prisma.terminal_devices.updateMany({
                    where: {
                        terminal_id: id,
                        device_type_id: device.device_type_id,
                        is_primary: true,
                        is_deleted: false,
                        ...(device.id ? { id: { not: device.id } } : {}),
                    },
                    data: {
                        is_primary: false,
                    },
                });
            }

            // Delete devices marked for deletion
            if (devicesToDelete.length > 0) {
                await prisma.terminal_devices.updateMany({
                    where: {
                        id: { in: devicesToDelete.map((d) => d.id!) },
                        terminal_id: id,
                    },
                    data: {
                        is_deleted: true,
                        is_active: false,
                    },
                });
            }

            // Update existing terminal_devices
            for (const device of devicesToUpdate) {
                await prisma.terminal_devices.update({
                    where: { id: device.id },
                    data: {
                        device_id: device.device_id,
                        device_type_id: device.device_type_id,
                        is_primary: device.is_primary ?? false,
                        sort_order: device.sort_order ?? 0,
                        is_active: device.is_active ?? true,
                    },
                });
            }

            // Create new terminal_devices
            if (devicesToCreate.length > 0) {
                await prisma.terminal_devices.createMany({
                    data: devicesToCreate.map((device) => ({
                        terminal_id: id,
                        device_id: device.device_id,
                        device_type_id: device.device_type_id,
                        is_primary: device.is_primary ?? false,
                        sort_order: device.sort_order ?? 0,
                        is_active: device.is_active ?? true,
                        is_deleted: false,
                    })),
                });
            }
        }

        const updateData: any = {};

        Object.keys(payload).forEach((key) => {
            if (key !== 'devices' && payload[key as keyof UpdateTerminalPayload] !== undefined) {
                updateData[key] = payload[key as keyof UpdateTerminalPayload];
            }
        });

        const updatedTerminal = await prisma.terminal.update({
            where: { id },
            data: updateData,
            include: {
                sub_location: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                terminalDevices: {
                    where: { is_deleted: false },
                    include: {
                        device_type: {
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
                                code: true,
                                vendor: true,
                                model_number: true,
                                supports_print: true,
                                supports_scan: true,
                                config: true,
                            },
                        },
                    },
                    orderBy: {
                        sort_order: 'asc',
                    },
                },
            },
        });

        const { is_deleted, ...terminalResponse } = updatedTerminal;

        return terminalResponse;
    }

    async deleteTerminal(id: string) {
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

        const { is_deleted, ...terminalResponse } = deletedTerminal;

        return terminalResponse;
    }

    /**
     * Process heartbeat from terminal
     * Updates last_sync_at and status
     */
    async processHeartbeat(terminal_id: string, status?: string, ip_address?: string, metadata?: any) {
        // Find terminal
        const terminal = await prisma.terminal.findFirst({
            where: {
                id: terminal_id,
                is_deleted: false,
            },
        });

        if (!terminal) {
            throw new Error('Terminal not found');
        }

        // Update terminal with heartbeat info
        const updatedTerminal = await prisma.terminal.update({
            where: { id: terminal_id },
            data: {
                last_sync_at: new Date(),
                status: status || terminal.status,
                ip_address: ip_address || terminal.ip_address,
                configuration: metadata
                    ? {
                        ...(terminal.configuration as any),
                        last_heartbeat_metadata: metadata,
                    }
                    : terminal.configuration,
            },
            select: {
                id: true,
                name: true,
                code: true,
                status: true,
                last_sync_at: true,
                ip_address: true,
            },
        });

        return {
            success: true,
            message: 'Heartbeat received successfully',
            terminal_status: updatedTerminal.status,
            last_heartbeat: updatedTerminal.last_sync_at!,
            terminal: updatedTerminal,
        };
    }

    async checkOfflineTerminals() {
        const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000);

        // Find terminals that haven't sent heartbeat in 3 minutes
        const offlineTerminals = await prisma.terminal.findMany({
            where: {
                is_deleted: false,
                is_active: true,
                status: {
                    not: 'OFFLINE',
                },
                OR: [
                    {
                        last_sync_at: {
                            lt: threeMinutesAgo,
                        },
                    },
                    {
                        last_sync_at: null,
                    },
                ],
            },
        });

        if (offlineTerminals.length > 0) {
            // Update all offline terminals
            await prisma.terminal.updateMany({
                where: {
                    id: {
                        in: offlineTerminals.map((t) => t.id),
                    },
                },
                data: {
                    status: 'OFFLINE',
                },
            });

            console.log(`Marked ${offlineTerminals.length} terminals as OFFLINE`);
        }

        return {
            checked_at: new Date(),
            offline_count: offlineTerminals.length,
            terminal_ids: offlineTerminals.map((t) => t.id),
        };
    }
}
