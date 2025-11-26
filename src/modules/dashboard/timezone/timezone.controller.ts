import { TimezoneService } from "./timezone.service";
import { Request, Response } from "express";

const timezoneService = new TimezoneService();

export class TimezoneController {
    async getAllTimezones(req: Request, res: Response) {
        const { page = 1, limit = 10, is_all } = req.query;
        try {
            const { timezones, total } = await timezoneService.getAllTimezones(req.query);

            if (is_all) {
                res.success(timezones, 'Timezones fetched successfully');
            } else {
                res.paginated(
                    timezones,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Timezones fetched successfully',
                );
            }
        } catch (error: any) {
            console.log("getAllTimezones error", error);
            res.fail((error as Error).message || 'Internal server error');

        }
    }
}
