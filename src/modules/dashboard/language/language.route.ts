import { Router } from "express";
import { LanguageController } from "./language.controller";


const router = Router();

router.get('/', LanguageController.getAllLanguages);

export default router;