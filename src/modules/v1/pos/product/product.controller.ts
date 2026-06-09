import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { NextFunction, Response } from 'express';
import { ProductService } from './product.service';

const productService = new ProductService();

export class ProductController {
  async getAllProducts(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { date, category_id, product_type, tickets_view, event_tickets_view } = req.query;
      const user = req.user;
      const token_record = user.token_record;
      const dateToSend = date ? new Date(date as string) : undefined;
      const products = await productService.getAllProducts(
        token_record.business_unit_id,
        token_record.location_id,
        token_record.sub_location_id,
        category_id ? Number(category_id) : null,
        product_type ? (product_type as 'PRODUCT' | 'COURSE' | 'EVENT' | 'CASH_CARD') : null,
        user,
        {
          tickets_view: tickets_view as any,
          event_tickets_view: event_tickets_view as any,
        },
        dateToSend,
        req.posSession?.sale_channel_id ?? undefined,
      );
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      console.log('getAllProducts error:', error);
      next(error);
    }
  }

  async getProductsSearch(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { search } = req.query;
      const { product_type } = req.params;
      const products = await productService.getProductsSearch(
        req.user,
        product_type as 'PRODUCT' | 'COURSE' | 'EVENT' | 'CASH_CARD',
        typeof search === 'string' ? search : '',
      );
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      console.log('getProductsSearch error:', error);
      next(error);
    }
  }
}
