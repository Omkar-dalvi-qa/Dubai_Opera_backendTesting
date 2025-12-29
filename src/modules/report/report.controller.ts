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

      const consolidated =
        String(req.query["consolidated"]).toLowerCase() === "true";

      const search = req.query["search"]
        ? String(req.query["search"])
        : undefined;

      const data = await reportService.getTransactionReport({
        fromDate,
        toDate,
        businessUnitId,
        userId,
        consolidated,
        search,
      });

      res.success(data, "Transaction report fetched successfully");
    } catch (error) {
      console.error("getTransactionReport error:", error);
      res.fail("Failed to fetch transaction report");
    }
  }
}
