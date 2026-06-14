import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { ProductService } from './product.service';

const productService = new ProductService();

export class ProductController {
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
      const data = await productService.getProductBySlug(req, slug);
      res.success(data, 'Product fetched successfully');
    } catch (error) {
      next(error);
    }
  }
  async getAllEvents(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await productService.getAllEvents(req);
      res.success(data, 'Events fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getschedulesBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const data = await productService.getschedulesBySlug(req, slug);
      res.success(data, 'Schedules fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
