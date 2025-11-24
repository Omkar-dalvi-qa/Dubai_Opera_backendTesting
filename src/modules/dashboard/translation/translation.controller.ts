import { Request, Response } from "express";
import { getTranslations } from "./translation.service";

export const fetchTranslations = async (req: Request, res: Response): Promise<void> => {
    try {
        const { language, keys } = req.body;

        if (!language || !Array.isArray(keys) || keys.length === 0) {
            res.fail("language & keys are required");
            return;
        }

        const data = await getTranslations(language, keys);

        res.success(data);

    } catch (error) {
        console.error("Translation Error:", error);
        res.fail("Server Error");
    }
};
