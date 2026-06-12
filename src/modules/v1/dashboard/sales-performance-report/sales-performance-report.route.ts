import { Router } from "express";
import { SalesPerformanceReportController } from "./sales-performance-report.controller";
import { verifyUserToken } from "@/middleware/authmiddleware";
import { validateRequest } from '@/middleware/validateRequest';
import { getSalesPerformanceReportQuerySchema } from './sales-performance-report.validator';

const router = Router();
const r = new SalesPerformanceReportController();

router.get(
  "/",
  verifyUserToken,
    validateRequest({
    query: getSalesPerformanceReportQuerySchema,
  }),
  r.getSalesPerformanceReport
);

router.get('/excel', verifyUserToken, r.generateSalesPerformanceReportExcel);

export default router;
