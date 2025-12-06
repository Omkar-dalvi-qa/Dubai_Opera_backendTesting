import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { CommonService } from '@/modules/pos/common/common.service';
import { Response } from 'express';

const commonService = new CommonService();

export class CommonController {
  async getPaymentModes(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const paymentModes = await commonService.getPaymentModes();
      res.success(paymentModes, 'Payment modes fetched successfully');
    } catch (error) {
      console.log('getPaymentModes error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCategories(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const categories = await commonService.getCategories();
      res.success(categories, 'Categories fetched successfully');
    } catch (error) {
      console.log('getCategories error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
