import express from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { SettingsController } from './settings.controller';
import { updateSettingsBodySchema } from './settings.validator';
import { validateRequest } from '@/middleware/validateRequest';

const router = express.Router();

const settingsController = new SettingsController();

router.get(
    '/',
    verifyUserToken,
    settingsController.getSettings,
);

router.put(
    "/",
    verifyUserToken,
    validateRequest({
        body: updateSettingsBodySchema,
    }),
    settingsController.updateSettings
);

export default router;