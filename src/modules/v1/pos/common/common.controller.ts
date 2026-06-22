import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { CommonService } from '@/modules/v1/pos/common/common.service';
import { NextFunction, Response } from 'express';
import { generateTicketPDFOpera } from '@/templates/ticket-pdf';
import { generateReceiptPDF } from '@/templates/receipt-pdf';
import { convertElementsToPdf } from '@/utils/print.service';

const commonService = new CommonService();

export class CommonController {
  async getPaymentModes(
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const paymentModes = await commonService.getPaymentModes();
      res.success(paymentModes, 'Payment modes fetched successfully');
    } catch (error) {
      console.log('getPaymentModes error:', error);
      next(error);
    }
  }

  async getCountries(
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const countries = await commonService.getCountries();
      res.success(countries, 'Countries fetched successfully');
    } catch (error) {
      console.log('getCountries error:', error);
      next(error);
    }
  }

  async getCurrencyDetail(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const user = req.user;
      const currencyDetail = await commonService.getCurrencyDetail(user);
      res.success(currencyDetail, 'Currency detail fetched successfully');
    } catch (error) {
      console.log('getCurrencyDetail error:', error);
      next(error);
    }
  }

  async getCategories(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const productType = req.query['product_type'] as "PRODUCT" | "COURSE" | "EVENT" | "CASH_CARD" | undefined;
      const date = req.query['date'] as string | undefined;
      const categories = await commonService.getCategories(req.user, productType, date);
      res.success(categories, 'Categories fetched successfully');
    } catch (error) {
      console.log('getCategories error:', error);
      next(error);
    }
  }

  async getCashRegisterDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const user = req.user;
      const cashRegisterDetails = await commonService.getCashRegisterDetails(user);
      res.success(cashRegisterDetails, 'Cash register details fetched successfully');
    } catch (error) {
      console.log('getCashRegisterDetails error:', error);
      next(error);
    }
  }

  async getTodaySales(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const user = req.user;
      const todaySales = await commonService.getTodaySales(user);
      res.success(todaySales, 'Today sales fetched successfully');
    } catch (error) {
      console.log('getTodaySales error:', error);
      next(error);
    }
  }

  async getLastOrderNumber(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const user = req.user;
      const lastOrderNumber = await commonService.getLastOrderNumber(user);
      res.success(lastOrderNumber, 'Last order number fetched successfully');
    } catch (error) {
      console.log('getLastOrderNumber error:', error);
      next(error);
    }
  }
  
  async getTicketPdf(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const body = req.body;
      const pdfBuffer = await generateTicketPDFOpera(body);
      res.set('Content-Type', 'application/pdf');
      res.set('Content-Disposition', 'attachment; filename="ticket.pdf"');
      res.send(pdfBuffer);
    } catch (error) {
      console.log('getTicketPdf error:', error);
      next(error);
    }
  }

  async getReceiptPdf(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const body = req.body;
      const pdfBuffer = await generateReceiptPDF(body);
      res.set('Content-Type', 'application/pdf');
      res.set('Content-Disposition', 'attachment; filename="receipt.pdf"');
      res.send(pdfBuffer);
    } catch (error) {
      console.log('getReceiptPdf error:', error);
      next(error);
    }
  }

  async verifySupervisor(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await commonService.verifySupervisor(req.user, req.body);
      res.success(result, 'Supervisor verified successfully');
    } catch (error) {
      console.log('verifySupervisor error:', error);
      next(error);
    }
  }

  async getTicketPrintPdf(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { elemResults, pageWidth, pageHeight } = req.body;

      const pdfBuffer = await convertElementsToPdf(
        elemResults,
        pageWidth,
        pageHeight,
      );

      res.set('Content-Type', 'application/pdf');
      res.set('Content-Disposition', 'attachment; filename="ticket-print.pdf"');
      res.send(pdfBuffer);
    } catch (error) {
      console.log('getTicketPrintPdf error:', error);
      next(error);
    }
  }

  async getAppleCalenderIcs(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const barcode = String(req.params['barcode'] ?? '').trim();
      const { ics, filename } = await commonService.getAppleCalenderIcs(barcode);
      res.set('Content-Type', 'text/calendar; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(ics);
    } catch (error) {
      console.log('getAppleCalenderIcs error:', error);
      next(error);
    }
  }

  async enablePosPrint(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const orderNumber = String(req.params['order_number'] ?? '').trim();
      const user = req.user;
      const enablePosPrintResult = await commonService.enablePosPrint(user, orderNumber);
      res.success(enablePosPrintResult, 'Pos print enable status fetched successfully');
    } catch (error) {
      console.log('enablePosPrint error:', error);
      next(error);
    }
  }
}
