import { Router } from 'express';
import { DeviceController } from './device.controller';
import {
  createDeviceBodySchema,
  getAllDevicesQuerySchema,
  deviceIdParamsSchema,
  updateDeviceBodySchema,
  deleteBulkDeviceQuerySchema,
} from './device.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const deviceController = new DeviceController();

const router = Router();

router.get(
  '/',
  verifyUserToken,
  validateRequest({
    query: getAllDevicesQuerySchema,
  }),
  deviceController.getAllDevices,
);

router.get(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: deviceIdParamsSchema,
  }),
  deviceController.getDeviceById,
);

router.post(
  '/',
  verifyUserToken,
  validateRequest({
    body: createDeviceBodySchema,
  }),
  deviceController.createDevice,
);

router.put(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: deviceIdParamsSchema,
    body: updateDeviceBodySchema,
  }),
  deviceController.updateDevice,
);

router.delete(
  '/',
  verifyUserToken,
  validateRequest({
    query: deleteBulkDeviceQuerySchema,
  }),
  deviceController.deleteDeviceBulk,
);

router.delete(
  '/:id',
  verifyUserToken,
  validateRequest({
    params: deviceIdParamsSchema,
  }),
  deviceController.deleteDevice,
);

export default router;

