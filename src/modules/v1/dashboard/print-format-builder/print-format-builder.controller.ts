import { NextFunction, Response } from 'express';
import { PrintFormatBuilderService } from './print-format-builder.service';
import {
  CreatePrintFormatBuilderPayload,
  UpdatePrintFormatBuilderPayload,
} from './print-format-builder.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const printFormatBuilderService = new PrintFormatBuilderService();

export class PrintFormatBuilderController {
  async getAllPrintFormatBuilders(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'updated_at:desc', is_active, business_unit_id, format_type } = req.query;

      // Normalize query params to avoid accidental filters when values are undefined
      const normalizedSearch =
        typeof search === 'string' && search.trim().length > 0 ? search : undefined;

      const normalizedIsAll =
        typeof is_all === 'string' ? is_all === 'true' || is_all === '1' : Boolean(is_all);

      const normalizedIsActive =
        typeof is_active === 'string'
          ? is_active === 'true'
          : is_active !== undefined
            ? Boolean(is_active)
            : undefined;

      const { data, total } = await printFormatBuilderService.getAllPrintFormatBuilders({
        page: Number(page),
        limit: Number(limit),
        search: normalizedSearch,
        is_all: normalizedIsAll,
        sort: String(sort),
        is_active: normalizedIsActive,
        business_unit_id: business_unit_id ? Number(business_unit_id) : undefined,
        format_type: format_type ? String(format_type) : undefined,
      }, req.user);

      if (normalizedIsAll) {
        res.success(data, 'Print format builders fetched successfully');
      } else {
        res.paginated(
          data,
          Number(page),
          Number(limit),
          Number(total),
          'Print format builders fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getPrintFormatBuilderById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;

      if (!id) {
        res.fail('Print format builder ID is required');
        return;
      }

      const layout = await printFormatBuilderService.getPrintFormatBuilderById(Number(id));
      res.success(layout, 'Print format builder fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async createPrintFormatBuilder(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreatePrintFormatBuilderPayload = req.body;
      const organizationId = req.user?.data_scope?.organization;
      const userId = req.user?.id;

      if (!organizationId || !userId) {
        res.fail('Organization ID and User ID are required');
        return;
      }

      const layout = await printFormatBuilderService.createPrintFormatBuilder(
        payload,
        organizationId,
        userId,
      );
      res.success(layout, 'Print format builder created successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async updatePrintFormatBuilder(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePrintFormatBuilderPayload = req.body;
      const organizationId = req.user?.data_scope?.organization;

      if (!id) {
        res.fail('Print format builder ID is required');
        return;
      }

      if (!organizationId) {
        res.fail('Organization ID is required');
        return;
      }

      const layout = await printFormatBuilderService.updatePrintFormatBuilder(
        Number(id),
        payload,
        organizationId,
      );
      res.success(layout, 'Print format builder updated successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async deletePrintFormatBuilder(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;

      if (!id) {
        res.fail('Print format builder ID is required');
        return;
      }

      await printFormatBuilderService.deletePrintFormatBuilder(Number(id));
      res.success(null, 'Print format builder deleted successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async exportHtml(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as { id?: string };

      if (!id) {
        res.fail('Print format builder ID is required');
        return;
      }

      const html = await printFormatBuilderService.exportHtmlByLayoutId(Number(id));

      if (!html) {
        res.fail('No HTML content found for this layout');
        return;
      }

      res.success(html, 'HTML export generated successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async exportSdk(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as { id?: string };

      if (!id) {
        res.fail('Print format builder ID is required');
        return;
      }

      const sdk = await printFormatBuilderService.exportSdkByLayoutId(Number(id));

      if (!sdk) {
        res.fail('No SDK content found for this layout');
        return;
      }

      res.success(sdk, 'SDK export generated successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getReservationPrintData(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id?: string };
      // const organizationId = req.user?.data_scope?.organization as string | undefined;

      if (!transaction_id) {
        res.fail('Transaction ID is required');
        return;
      }

      const data = await printFormatBuilderService.getReservationPrintData(Number(transaction_id));
      res.success(data, 'Reservation print data fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async generatePreviewHTML(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { layout, elements, reservationData } = req.body;

      if (!layout || !elements) {
        res.fail('Layout and element data is required');
        return;
      }

      const data = await printFormatBuilderService.generatePreviewHTML(layout, elements, reservationData);

      res.success(data, 'Html generated successfully');
    } catch (error) {

      next(error);
    }
  }
}
