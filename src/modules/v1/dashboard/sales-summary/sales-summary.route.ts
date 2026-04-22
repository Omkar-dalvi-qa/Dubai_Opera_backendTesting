import { Router } from "express";
import { SaleSummaryController } from "./sales-summary.controller";
import { verifyUserToken } from "@/middleware/authmiddleware";
import { validateRequest } from '@/middleware/validateRequest';
import { getSalesSummaryQuerySchema } from './sales-summary.validator';

const router = Router();
const r = new SaleSummaryController();

router.get(
  "/",
  verifyUserToken,
    validateRequest({
    query: getSalesSummaryQuerySchema,
  }),
  r.getSalesSummary
);

router.get(
  "/pdf",
  verifyUserToken,
  r.generateSalesSummaryPDF
);

router.get(
  "/excel",
  verifyUserToken,
  r.generateSalesSummaryExcel
);

export default router;
