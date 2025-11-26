import express from 'express';
import { verifyUserToken } from '@/middleware/authmiddleware';
import { SettingsController } from './settings.controller';
import { idParamsSchema } from '../support-ticket/support-ticket.validator';
import { updateSettingsBodySchema } from './settings.validator';
import { validateRequest } from '@/middleware/validateRequest';
import upload from '@/middleware/imageUpload';

const router = express.Router();

const settingsController = new SettingsController();

router.get(
    '/',
    verifyUserToken,
    settingsController.getSettings,
);

router.put(
    "/:id",
    verifyUserToken,
    upload.single("logo_url"),
    validateRequest({
        params: idParamsSchema,
        body: updateSettingsBodySchema,
    }),
    settingsController.updateSettings
);

export default router;