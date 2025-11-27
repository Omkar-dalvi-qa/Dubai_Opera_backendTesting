import { Router } from 'express';

import { DeviceTypeController } from './device-type.controller';
import {
    createDeviceTypeBodySchema,
    getAllDeviceTypesQuerySchema,
    deviceTypeIdParamsSchema,
    updateDeviceTypeBodySchema,
} from './device-type.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const deviceTypeController = new DeviceTypeController();

const router = Router();

router.get(
    '/',
    verifyUserToken,
    validateRequest({
        query: getAllDeviceTypesQuerySchema,
    }),
    deviceTypeController.getAllDeviceTypes,
);

router.get(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: deviceTypeIdParamsSchema,
    }),
    deviceTypeController.getDeviceTypeById,
);

router.post(
    '/',
    verifyUserToken,
    validateRequest({
        body: createDeviceTypeBodySchema,
    }),
    deviceTypeController.createDeviceType,
);

router.put(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: deviceTypeIdParamsSchema,
        body: updateDeviceTypeBodySchema,
    }),
    deviceTypeController.updateDeviceType,
);

router.delete(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: deviceTypeIdParamsSchema,
    }),
    deviceTypeController.deleteDeviceType,
);

export default router;
