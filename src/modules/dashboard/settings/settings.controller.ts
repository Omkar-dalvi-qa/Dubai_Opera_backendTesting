import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SettingsService } from './settings.service';
import { Request, Response } from 'express';

const settingsService = new SettingsService();

export class SettingsController {

    getSettings = async (_req: Request, res: Response): Promise<void> => {
        try {
            const settings = await settingsService.getSettings();
            res.success(settings, 'Settings fetched successfully');
        } catch (error: any) {
            console.log("getSettings error", error);
            res.fail(error.message || "Failed to get settings");
        }
    };

    updateSettings = async (req: AuthenticatedRequest, res: Response) => {
        try {
            const updated = await settingsService.updateSettings(req);
            return res.success(updated, "Settings updated successfully");
        } catch (error: any) {
            console.log("updateSettings error", error);
            return res.fail(error.message || "Failed to update settings");
        }
    };
}