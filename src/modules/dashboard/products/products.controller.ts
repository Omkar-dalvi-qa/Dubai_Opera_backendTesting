import { NextFunction, Response } from 'express';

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
        business_unit_id: business_unit_id ? Number(business_unit_id) : null,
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
      const product = await productService.getProductById(Number(id));
      res.success(product, 'Product found successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createProduct(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {

      const payload: CreateProductPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.createProduct(organization_id, payload);
      res.created(product, payload.isCopyMode ? 'Product copied successfully' : 'Product created successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error)
      // res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateProductPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.updateProduct(
        organization_id,
        Number(id),
        payload,
      );
      res.success(product, payload.isCopyMode ? 'Product copied successfully' : 'Product created successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.deleteProduct(organization_id, Number(id));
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
        Number(business_unit_id),
        location_id ? Number(location_id) : null,
        sub_location_id ? Number(sub_location_id) : null,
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
        Number(business_unit_id),
        req.user,
      );
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTicketTypesByProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { product_ids } = req.query;
      const organization_id = req.user.data_scope.organization;

      if (!product_ids) {
        res.fail('product_ids is required');
        return;
      }

      // Parse product_ids - can be comma-separated string or array
      const productIdsArray = Array.isArray(product_ids)
        ? product_ids.map((id) => Number(id))
        : String(product_ids)
            .split(',')
            .map((id) => Number(id.trim()))
            .filter((id) => !isNaN(id));

      if (productIdsArray.length === 0) {
        res.fail('At least one valid product_id is required');
        return;
      }

      const ticketTypes = await productService.getTicketTypesByProducts(
        productIdsArray,
        organization_id,
      );
      res.success(ticketTypes, 'Ticket types fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
