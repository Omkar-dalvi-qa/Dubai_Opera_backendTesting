import { Router } from "express";
import { ReportController } from "./report.controller";
import { verifyUserToken } from "@/middleware/authmiddleware";

const router = Router();
const r = new ReportController();

/* ---------------- META ---------------- */

router.get(
  "/getAllPOSAndBusinessUnits",
  verifyUserToken,
  r.getAllPOSAndBusinessUnits
);

/* ---------------- SALES SUMMARY ---------------- */

router.get(
  "/getSalesSummary",
  verifyUserToken,
  r.getSalesSummary
);

router.get(
  "/getSalesSummary/pdf",
  verifyUserToken,
  r.generateSalesSummaryPDF
);

router.get(
  "/getSalesSummary/excel",
  verifyUserToken,
  r.generateSalesSummaryExcel
);

/* ---------------- TRANSACTION REPORT ---------------- */

router.get(
  "/getTransactionReport",
  verifyUserToken,
  r.getTransactionReport
);

router.get(
  "/getTransactionReport/excel",
  verifyUserToken,
  r.generateTransactionReportExcel
);

export default router;
