import { Request, Response } from "express";
import { LanguageService } from "./language.services";

const languageService = new LanguageService();


export class LanguageController {

    static async getAllLanguages(req: Request, res: Response): Promise<void> {
        const { is_all, page, limit } = req.query
        try {
            const { languages, total } = await languageService.getLanguages(req.query);

            const isAll = String(is_all) === "true";
            if (isAll) {
                res.success(
                    languages,
                    'Languages fetched successfully'
                )
            } else {
                res.paginated(
                    languages,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Languages fetched successfully',
                );
            }
        } catch (error) {
            console.log("getAllLanguages error:", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
