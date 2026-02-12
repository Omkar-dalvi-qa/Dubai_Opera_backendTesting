import { NextFunction, Response } from 'express';
import { DeviceService } from './device.service';
import { CreateDevicePayload, UpdateDevicePayload } from './device.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const deviceService = new DeviceService();

export class DeviceController {
  async getAllDevices(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { devices, total } = await deviceService.getAllDevices(req.query, req.user!);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(devices.data, 'Devices fetched successfully');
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
      next(error);
    }
  }

  async getDeviceById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const device = await deviceService.getDeviceById(Number(id), req.user!);
      res.success(device, 'Device found successfully');
    } catch (error) {
      console.log('getDeviceById error:', error);
      next(error);
    }
  }

  async createDevice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const deviceData: CreateDevicePayload = req.body;
      const device = await deviceService.createDevice(deviceData, req.user!);
      res.created(device, 'Device created successfully');
    } catch (error) {
      console.log('createDevice error:', error);
      next(error);
    }
  }

  async updateDevice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const deviceData: UpdateDevicePayload = req.body;
      const device = await deviceService.updateDevice(Number(id), deviceData, req.user!);
      res.success(device, 'Device updated successfully');
    } catch (error) {
      console.log('updateDevice error:', error);
      next(error);
    }
  }

  async deleteDevice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const device = await deviceService.deleteDevice(Number(id), req.user!);
      res.success(device, 'Device deleted successfully');
    } catch (error) {
      console.log('deleteDevice error:', error);
      next(error);
    }
  }

  async deleteDeviceBulk(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await deviceService.deleteDeviceBulk(ids, req.user!);
      res.success(result, `Device(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteDeviceBulk error:', error);
      next(error);
    }
  }
}
