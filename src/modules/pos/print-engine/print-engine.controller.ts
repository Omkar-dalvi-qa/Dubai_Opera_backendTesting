import { NextFunction, Response } from 'express';
import { PrintEngineService } from './print-engine.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const printEngineService = new PrintEngineService();

export class PrintEngineController {
  async getHtml(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { format_type, transaction_id } = req.query;
      const data = await printEngineService.getHtml({ format_type: String(format_type), transaction_id: Number(transaction_id) });
      res.success(data, 'Print html fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getHtmlToPdf(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { html } = req.body;

      if (!html) {
        throw new Error("HTML content is required");
      }

      const pdfBuffer = await printEngineService.getHtmlToPdf(html);

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=ticket.pdf"
      );

      res.status(200).end(pdfBuffer);
    } catch (error) {
      next(error);
    }
  }
}
