import { AuthenticatedRequest } from "@/middleware/authmiddleware";
import { ReportService } from "@/modules/report/report.service";
import { Response } from "express";

const reportService = new ReportService();

export class ReportController {
  async getAllPOSAndBusinessUnits(
    _req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      const data = await reportService.getAllPOSAndBusinessUnits();
      res.success(data, "POS and Business Units fetched successfully");
    } catch (error) {
      console.error("getAllPOSAndBusinessUnits error:", error);
      res.fail("Failed to fetch POS and Business Units");
    }
  }

  /* ---------------- SALES SUMMARY (JSON) ---------------- */

  async getSalesSummary(req: AuthenticatedRequest, res: Response) {
    try {
      const consolidated =
        String(req.query["consolidated"]).toLowerCase() === "true";

      const fromDate = req.query["fromDate"]
        ? new Date(req.query["fromDate"] as string)
        : undefined;

      const toDate = req.query["toDate"]
        ? new Date(req.query["toDate"] as string)
        : undefined;

      const businessUnitId = req.query["businessUnitId"]
        ? Number(req.query["businessUnitId"])
        : undefined;

      const userId = req.query["userId"]
        ? Number(req.query["userId"])
        : undefined;

      const search = req.query["search"]
        ? String(req.query["search"])
        : undefined;

      const data = await reportService.getSalesSummary({
        consolidated,
        fromDate,
        toDate,
        businessUnitId,
        userId,
        search,
      });

      res.success(data, "Sales summary fetched successfully");
    } catch (error) {
      console.error("getSalesSummary error:", error);
      res.fail("Failed to fetch sales summary");
    }
  }

  /* ---------------- SALES SUMMARY (PDF) ---------------- */

  async generateSalesSummaryPDF(req: AuthenticatedRequest, res: Response) {
    try {
      const consolidated =
        String(req.query["consolidated"]).toLowerCase() === "true";

      const fromDate = req.query["fromDate"]
        ? new Date(req.query["fromDate"] as string)
        : undefined;

      const toDate = req.query["toDate"]
        ? new Date(req.query["toDate"] as string)
        : undefined;

      const businessUnitId = req.query["businessUnitId"]
        ? Number(req.query["businessUnitId"])
        : undefined;

      const userId = req.query["userId"]
        ? Number(req.query["userId"])
        : undefined;

      const search = req.query["search"]
        ? String(req.query["search"])
        : undefined;

      /* 1️⃣ Fetch data using existing logic */
      const rows = await reportService.getSalesSummary({
        consolidated,
        fromDate,
        toDate,
        businessUnitId,
        userId,
        search,
      });

      /* 2️⃣ Set response headers */
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="sales-summary.pdf"'
      );

      /* 3️⃣ Generate and stream PDF */
      await reportService.generateSalesSummaryPDF(res, rows, {
        title: "Sales Summary",
        fromDate: fromDate?.toISOString().split("T")[0],
        toDate: toDate?.toISOString().split("T")[0],
        consolidated,
        businessUnitId,
        userId,
        search,
      });

    } catch (error) {
      console.error("downloadSalesSummaryPDF error:", error);
      res.fail("Failed to generate sales summary PDF");
    }
  }

  /* ---------------- SALES SUMMARY (PDF) ---------------- */
  async generateSalesSummaryExcel(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      /* -------- Parse query params -------- */

      const consolidated =
        String(req.query["consolidated"]).toLowerCase() === "true";

      const fromDate = req.query["fromDate"]
        ? new Date(req.query["fromDate"] as string)
        : undefined;

      const toDate = req.query["toDate"]
        ? new Date(req.query["toDate"] as string)
        : undefined;

      const businessUnitId = req.query["businessUnitId"]
        ? Number(req.query["businessUnitId"])
        : undefined;

      const userId = req.query["userId"]
        ? Number(req.query["userId"])
        : undefined;

      const search = req.query["search"]
        ? String(req.query["search"])
        : undefined;

      /* -------- Fetch data -------- */

      const rows = await reportService.getSalesSummary({
        consolidated,
        fromDate,
        toDate,
        businessUnitId,
        userId,
        search,
      });

      /* -------- Set response headers -------- */

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="sales-summary.xlsx"'
      );

      /* -------- Generate and stream Excel -------- */

      await reportService.generateSalesSummaryExcel(res, rows, {
        title: "Sales Summary",
        fromDate: fromDate?.toISOString().split("T")[0],
        toDate: toDate?.toISOString().split("T")[0],
        consolidated,
        businessUnitId,
        userId,
        search,
      });
    } catch (error) {
      console.error("downloadSalesSummaryExcel error:", error);
      res.fail("Failed to generate sales summary Excel");
    }
  }

  /* ---------------- TRANSACTION REPORT ---------------- */

  async getTransactionReport(req: AuthenticatedRequest, res: Response) {
    try {
      const fromDate = req.query["fromDate"]
        ? new Date(req.query["fromDate"] as string)
        : undefined;

      const toDate = req.query["toDate"]
        ? new Date(req.query["toDate"] as string)
        : undefined;

      const businessUnitId = req.query["businessUnitId"]
        ? Number(req.query["businessUnitId"])
        : undefined;

      const userId = req.query["userId"]
        ? Number(req.query["userId"])
        : undefined;

      const search = req.query["search"]
        ? String(req.query["search"])
        : undefined;

      const consolidated = req.query["consolidated"]
        ? String(req.query["consolidated"]).toLowerCase() === "true"
        : undefined;

      const data = await reportService.getTransactionReport({
        fromDate,
        toDate,
        businessUnitId,
        userId,
        search,
        consolidated
      });

      res.success(data, "Transaction report fetched successfully");
    } catch (error) {
      console.error("getTransactionReport error:", error);
      res.fail("Failed to fetch transaction report");
    }
  }

  /* ---------------- TRANSACTION REPORT (EXCEL) ---------------- */
  async generateTransactionReportExcel(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      const fromDate = req.query["fromDate"]
        ? new Date(req.query["fromDate"] as string)
        : undefined;

      const toDate = req.query["toDate"]
        ? new Date(req.query["toDate"] as string)
        : undefined;

      const businessUnitId = req.query["businessUnitId"]
        ? Number(req.query["businessUnitId"])
        : undefined;

      const userId = req.query["userId"]
        ? Number(req.query["userId"])
        : undefined;

      const search = req.query["search"]
        ? String(req.query["search"])
        : undefined;
      
      const consolidated = req.query["consolidated"]
        ? String(req.query["consolidated"]).toLowerCase() === "true"
        : undefined;

      /* 1️⃣ Fetch data */
      const rows = await reportService.getTransactionReport({
        fromDate,
        toDate,
        businessUnitId,
        userId,
        search,
        consolidated
      });

      /* 2️⃣ Set response headers */
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="transaction-report.xlsx"'
      );

      /* 3️⃣ Generate and stream Excel */
      await reportService.generateTransactionReportExcel(res, rows, {
        title: "Transaction Report",
        businessUnitId,
        userId,
        search,
        fromDate: fromDate?.toISOString().split("T")[0],
        toDate: toDate?.toISOString().split("T")[0],
        consolidated
      });
    } catch (error) {
      console.error("generateTransactionReportExcel error:", error);
      res.fail("Failed to generate transaction report excel");
    }
  }

}
