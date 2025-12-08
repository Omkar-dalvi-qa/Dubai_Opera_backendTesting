import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { Response } from 'express';
import { ProductService } from './product.service';

const productService = new ProductService();

export class ProductController {
  async getAllProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id, location_id, sub_location_id, date, category_id } = req.query;
      const user = req.user;
      const products = await productService.getAllProducts(
        business_unit_id as string,
        location_id as string,
        sub_location_id as string,
        date as string,
        category_id as string,
        user,
      );
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      console.log('getAllProducts error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
