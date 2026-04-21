import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbProcurementService } from './procurement.service';

const service = new FnbProcurementService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

function badRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

export class FnbProcurementController {
  async listPurchaseOrders(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listPurchaseOrders(req);
      res.success(data, 'Purchase orders retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createPurchaseOrder(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createPurchaseOrder(req);
      res.created(row, 'Purchase order created successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Vendor was not found') {
        notFound(res, msg);
        return;
      }
      if (msg === 'Body must include a non-empty lines array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async getPurchaseOrderById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getPurchaseOrderById(req, Number(req.params['id']));
      res.success(row, 'Purchase order retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Purchase order was not found') {
        notFound(res, 'Purchase order was not found');
        return;
      }
      next(e);
    }
  }

  async updatePurchaseOrder(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updatePurchaseOrder(req, Number(req.params['id']));
      res.success(row, 'Purchase order updated successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Purchase order was not found') {
        notFound(res, msg);
        return;
      }
      if (msg === 'Purchase order is locked') {
        res.status(409).json({ success: false, message: msg });
        return;
      }
      next(e);
    }
  }

  async approvePurchaseOrder(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.approvePurchaseOrder(req, Number(req.params['id']));
      res.success(row, 'Purchase order approved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Purchase order was not found') {
        notFound(res, msg);
        return;
      }
      if (msg === 'Purchase order is locked') {
        res.status(409).json({ success: false, message: msg });
        return;
      }
      next(e);
    }
  }

  async getPurchaseOrderHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getPurchaseOrderHistory(req, Number(req.params['id']));
      res.success(data, 'Purchase order history retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Purchase order was not found') {
        notFound(res, 'Purchase order was not found');
        return;
      }
      next(e);
    }
  }

  async listInvoices(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listInvoices(req);
      res.success(data, 'Invoices retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createInvoice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createInvoice(req);
      res.created(row, 'Invoice created successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Body must include a non-empty lines array') {
        badRequest(res, (e as Error).message);
        return;
      }
      next(e);
    }
  }

  async getInvoiceById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getInvoiceById(req, Number(req.params['id']));
      res.success(row, 'Invoice retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Invoice was not found') {
        notFound(res, 'Invoice was not found');
        return;
      }
      next(e);
    }
  }

  async updateInvoice(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateInvoice(req, Number(req.params['id']));
      res.success(row, 'Invoice updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Invoice was not found') {
        notFound(res, 'Invoice was not found');
        return;
      }
      next(e);
    }
  }
}
