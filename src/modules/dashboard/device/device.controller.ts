import { Request, Response } from 'express';

import { DeviceService } from './device.service';
import { CreateDevicePayload, UpdateDevicePayload } from './device.types';

const deviceService = new DeviceService();

export class DeviceController {
    async getAllDevices(req: Request, res: Response): Promise<void> {
        const { is_all, page, limit } = req.query;
        try {
            const { devices, total } = await deviceService.getAllDevices(req.query);

            const isAll = String(is_all) === 'true';
            if (isAll) {
                res.success(
                    devices.data,
                    'Devices fetched successfully'
                );
            } else {
                res.paginated(
                    devices,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Devices fetched successfully',
                );
            }
        } catch (error) {
            console.log('getAllDevices error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async getDeviceById(req: Request, res: Response) {
        const { id } = req.params;
        try {
            const device = await deviceService.getDeviceById(String(id));
            res.success(device, 'Device found successfully');
        } catch (error) {
            console.log('getDeviceById error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createDevice(req: Request, res: Response) {
        try {
            const deviceData: CreateDevicePayload = req.body;
            const device = await deviceService.createDevice(deviceData);
            res.created(device, 'Device created successfully');
        } catch (error) {
            console.log('createDevice error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateDevice(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const deviceData: UpdateDevicePayload = req.body;
            const device = await deviceService.updateDevice(String(id), deviceData);
            res.success(device, 'Device updated successfully');
        } catch (error) {
            console.log('updateDevice error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async deleteDevice(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const device = await deviceService.deleteDevice(String(id));
            res.success(device, 'Device deleted successfully');
        } catch (error) {
            console.log('deleteDevice error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
