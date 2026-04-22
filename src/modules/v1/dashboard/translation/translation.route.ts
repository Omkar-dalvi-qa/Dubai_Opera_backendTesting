import express from "express";
import { fetchTranslations } from "./translation.controller";

const router = express.Router();

router.post("/", fetchTranslations);

export default router;
