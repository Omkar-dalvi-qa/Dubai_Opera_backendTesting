import { NextFunction, Request, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { ProductService } from './product.service';

const productService = new ProductService();

export class ProductController {
  async getHealth(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await productService.getHealth();
      res.success(data, 'Product external module is healthy');
    } catch (error) {
      next(error);
    }
  }

  async getAllProducts(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await productService.getAllProducts(req);
      res.success(data, 'Products fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getProductBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const data = await productService.getProductBySlug(slug);
      res.success(data, 'Product fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
