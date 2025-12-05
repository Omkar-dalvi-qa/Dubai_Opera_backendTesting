import { Response } from 'express';

import { ProductService } from './products.service';
import { CreateProductPayload, UpdateProductPayload } from './products.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const productService = new ProductService();

export class ProductController {
  async getAllProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        product_type,
        status,
        business_unit_id,
        // sort = 'created_at:desc',
        // is_limited,
        // product_type,
        // status,
      } = req.query;

      const { products, total } = await productService.getAllProducts({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        product_type: product_type ? (String(product_type) as any) : null,
        status: status ? (String(status) as any) : null,
        business_unit_id: business_unit_id ? String(business_unit_id) : null,
      }, req.user);

      if (is_all) {
        res.success(products.data, 'Products fetched successfully');
      } else {
        res.paginated(
          products,
          Number(page),
          Number(limit),
          Number(total),
          'Products fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getProductById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const product = await productService.getProductById(String(id));
      res.success(product, 'Product found successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreateProductPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.createProduct(String(organization_id), payload);
      res.created(product, 'Product created successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateProductPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.updateProduct(
        String(organization_id),
        String(id),
        payload,
      );
      res.success(product, 'Product updated successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.deleteProduct(String(organization_id), String(id));
      res.success(product, 'Product deleted successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getAllTimeSlotRanges(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id, location_id, sub_location_id } = req.query;
      const timeSlotRanges = await productService.getAllTimeSlotRanges(
        String(business_unit_id),
        String(location_id),
        String(sub_location_id),
      );
      res.success(timeSlotRanges, 'Time slot ranges fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getBundleItems(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { product_id } = req.query;
      const organization_id = req.user.data_scope.organization;
      const bundleItems = await productService.getBundleItems(organization_id, Number(product_id));
      res.success(bundleItems, 'Bundle items fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getProductsByDistributionChannel(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id } = req.query;

      if (!business_unit_id) {
        res.fail('business_unit_id is required');
        return;
      }

      const products = await productService.getProductsByDistributionChannel(
        String(business_unit_id),
        req.user,
      );
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
