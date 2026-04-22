import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbItemsService } from './items.service';

const service = new FnbItemsService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

function badRequest(res: Response, message: string): void {
  res.status(400).json({ success: false, message });
}

const notFoundMessages = new Set([
  'Item was not found',
  'Food category was not found',
  'Recipe was not found',
  'Customization was not found',
  'Modifier category was not found',
  'Combo child item was not found',
  'Alternate item was not found',
]);

export class FnbItemsController {
  async listItems(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listItems(req);
      res.success(data, 'Items retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createItem(req);
      res.created(row, 'Item created successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg && notFoundMessages.has(msg)) {
        notFound(res, msg);
        return;
      }
      next(e);
    }
  }

  async getItemById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getItemById(req, Number(req.params['id']));
      res.success(row, 'Item retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async updateItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateItem(req, Number(req.params['id']));
      res.success(row, 'Item updated successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg && notFoundMessages.has(msg)) {
        notFound(res, msg);
        return;
      }
      next(e);
    }
  }

  async getItemContent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getItemContent(req, Number(req.params['id']));
      res.success(data, 'Item content retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async putItemContent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putItemContent(req, Number(req.params['id']));
      res.success(data, 'Item content saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Item was not found') {
        notFound(res, msg);
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async listCustomizations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listCustomizations(req);
      res.success(data, 'Customizations retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async createCustomization(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createCustomization(req);
      res.created(row, 'Customization created successfully');
    } catch (e) {
      next(e);
    }
  }

  async updateCustomization(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.updateCustomization(req, Number(req.params['id']));
      res.success(row, 'Customization updated successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Customization was not found') {
        notFound(res, 'Customization was not found');
        return;
      }
      next(e);
    }
  }

  async getCustomizationMappings(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getCustomizationMappings(req, Number(req.params['id']));
      res.success(data, 'Customization mappings retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async putCustomizationMappings(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putCustomizationMappings(req, Number(req.params['id']));
      res.success(data, 'Customization mappings saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Item was not found' || msg === 'Customization was not found') {
        notFound(res, msg ?? 'Not found');
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async getComboComponents(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getComboComponents(req, Number(req.params['id']));
      res.success(data, 'Combo components retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async putComboComponents(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putComboComponents(req, Number(req.params['id']));
      res.success(data, 'Combo components saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Item was not found' || msg === 'Combo child item was not found') {
        notFound(res, msg ?? 'Not found');
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async getModifierMappings(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getModifierMappings(req, Number(req.params['itemId']));
      res.success(data, 'Modifier mappings retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async putModifierMappings(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putModifierMappings(req, Number(req.params['itemId']));
      res.success(data, 'Modifier mappings saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Item was not found' || msg === 'Modifier category was not found') {
        notFound(res, msg ?? 'Not found');
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async getModifierAlternates(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.getModifierAlternates(req, Number(req.params['itemId']));
      res.success(data, 'Modifier alternates retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async putModifierAlternates(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.putModifierAlternates(req, Number(req.params['itemId']));
      res.success(data, 'Modifier alternates saved successfully');
    } catch (e: unknown) {
      const msg = (e as Error)?.message;
      if (msg === 'Item was not found' || msg === 'Alternate item was not found') {
        notFound(res, msg ?? 'Not found');
        return;
      }
      if (msg === 'Body must include rows array') {
        badRequest(res, msg);
        return;
      }
      next(e);
    }
  }

  async listCostPricesForItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listCostPricesForItem(req, Number(req.params['id']));
      res.success(data, 'Cost prices retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }

  async createCostPriceForItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.createCostPriceForItem(req, Number(req.params['id']));
      res.created(row, 'Cost price created successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Item was not found') {
        notFound(res, 'Item was not found');
        return;
      }
      next(e);
    }
  }
}
