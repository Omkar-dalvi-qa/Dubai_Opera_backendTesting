import { NextFunction, Request, Response } from 'express';
import { ProductService } from './product.service';

const productService = new ProductService();

export class ProductController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await productService.getHealth();
      res.success(data, 'Product external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
