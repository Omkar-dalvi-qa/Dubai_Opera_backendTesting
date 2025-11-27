import { Request, Response } from 'express';

import { DeviceTypeService } from './device-type.service';
import { CreateDeviceTypePayload, UpdateDeviceTypePayload } from './device-type.types';

const deviceTypeService = new DeviceTypeService();

export class DeviceTypeController {
    async getAllDeviceTypes(req: Request, res: Response): Promise<void> {
        const { is_all, page, limit } = req.query;
        try {
            const { deviceTypes, total } = await deviceTypeService.getAllDeviceTypes(req.query);

            const isAll = String(is_all) === 'true';
            if (isAll) {
                res.success(
                    deviceTypes.data,
                    'Device types fetched successfully'
                );
            } else {
                res.paginated(
                    deviceTypes,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Device types fetched successfully',
                );
            }
        } catch (error) {
            console.log('getAllDeviceTypes error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async getDeviceTypeById(req: Request, res: Response) {
        const { id } = req.params;
        try {
            const deviceType = await deviceTypeService.getDeviceTypeById(String(id));
            res.success(deviceType, 'Device type found successfully');
        } catch (error) {
            console.log('getDeviceTypeById error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createDeviceType(req: Request, res: Response) {
        try {
            const deviceTypeData: CreateDeviceTypePayload = req.body;
            const deviceType = await deviceTypeService.createDeviceType(deviceTypeData);
            res.created(deviceType, 'Device type created successfully');
        } catch (error) {
            console.log('createDeviceType error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateDeviceType(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const deviceTypeData: UpdateDeviceTypePayload = req.body;
            const deviceType = await deviceTypeService.updateDeviceType(String(id), deviceTypeData);
            res.success(deviceType, 'Device type updated successfully');
        } catch (error) {
            console.log('updateDeviceType error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async deleteDeviceType(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const deviceType = await deviceTypeService.deleteDeviceType(String(id));
            res.success(deviceType, 'Device type deleted successfully');
        } catch (error) {
            console.log('deleteDeviceType error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
