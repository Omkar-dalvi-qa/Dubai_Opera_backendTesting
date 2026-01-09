import { Request, Response, NextFunction } from 'express';
import { TestService } from './test.service';

const testService = new TestService();

export class TestController {
  /**
   * Get all price cards in seed file format
   * No authentication required
   */
  async getPriceCards(
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const priceCards = await testService.getPriceCards();
      res.success(priceCards, 'Price cards fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all products in seed file format
   * No authentication required
   */
  async getProducts(
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const products = await testService.getProducts();
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
