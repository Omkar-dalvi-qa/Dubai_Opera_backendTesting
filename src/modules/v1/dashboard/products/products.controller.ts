import { NextFunction, Response } from 'express';

import { ProductService } from './products.service';
import { ProductService as ProductDetService } from './product-det.services';
import { CreateProductPayload, UpdateProductPayload } from './products.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { prisma } from '@/config/prisma';
import {
  diffScalarFields,
  getProductAuditLogs,
  logProductAudit,
  resolveIdNamesInChanges,
} from '@/utils/product-audit';

const productService = new ProductService();
const productDetService = new ProductDetService();

export class ProductController {
  async getAllProducts(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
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

      const { products, total } = await productService.getAllProducts(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          product_type: product_type ? (String(product_type) as any) : null,
          status: status ? (String(status) as any) : null,
          business_unit_id: business_unit_id ? Number(business_unit_id) : null,
        },
        req.user,
      );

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
      next(error);
    }
  }

  async getProductById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const product = await productService.getProductById(Number(id));
      res.success(product, 'Product found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createProduct(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateProductPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.createProduct(organization_id, payload);
      res.created(
        product,
        payload.isCopyMode ? 'Product copied successfully' : 'Product created successfully',
      );
    } catch (error) {
      console.log('createProduct error:', error);
      next(error);
    }
  }

  async updateProduct(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateProductPayload = req.body;
      
      // console.log('Controller updateProduct - Received payload:', {
      //   hasCourseSessions: payload.course_sessions !== undefined,
      //   courseSessionsType: typeof payload.course_sessions,
      //   isArray: Array.isArray(payload.course_sessions),
      //   courseSessionsValue: payload.course_sessions,
      //   productType: payload.product_type,
      //   bodyKeys: Object.keys(req.body),
      // });
      
      const organization_id = req.user.data_scope.organization;

      // Snapshot scalar fields before the update so we can log what changed.
      const productId = Number(id);
      const before = payload.isCopyMode
        ? null
        : await prisma.product.findFirst({ where: { id: productId } });

      const product = await productService.updateProduct(organization_id, productId, payload);

      if (!payload.isCopyMode && before) {
        const after = await prisma.product.findFirst({ where: { id: productId } });
        const rawChanges = diffScalarFields(
          before as unknown as Record<string, unknown>,
          after as unknown as Record<string, unknown>,
        ).filter((c) => c.field !== 'updated_at');
        if (rawChanges.length > 0) {
          const changes = await resolveIdNamesInChanges(rawChanges);
          await logProductAudit({
            userId: req.user?.id ?? null,
            productId,
            action: 'PRODUCT_UPDATE',
            changes,
          });
        }
      }

      res.success(
        product,
        payload.isCopyMode ? 'Product copied successfully' : 'Product created successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  async getProductAuditLogs(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const logs = await getProductAuditLogs(Number(id));
      res.success(logs, 'Product logs fetched');
    } catch (error) {
      next(error);
    }
  }

  async deleteProduct(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const product = await productService.deleteProduct(organization_id, Number(id));
      res.success(product, 'Product deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteProductBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const organization_id = req.user.data_scope.organization;
      const result = await productService.deleteProductBulk(ids, organization_id);
      res.success(
        result,
        `Product(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAllTimeSlotRanges(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { business_unit_id, location_id, sub_location_id } = req.query;
      const timeSlotRanges = await productService.getAllTimeSlotRanges(
        Number(business_unit_id),
        location_id ? Number(location_id) : null,
        sub_location_id ? Number(sub_location_id) : null,
      );
      res.success(timeSlotRanges, 'Time slot ranges fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getBundleItems(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { product_id } = req.query;
      const organization_id = req.user.data_scope.organization;
      const bundleItems = await productService.getBundleItems(organization_id, Number(product_id));
      res.success(bundleItems, 'Bundle items fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getProductsByDistributionChannel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { business_unit_id, product_type, status } = req.query;

      if (!business_unit_id) {
        res.fail('business_unit_id is required');
        return;
      }

      const products = await productService.getProductsByDistributionChannel(
        Number(business_unit_id),
        req.user,
        product_type ? (String(product_type) as any) : undefined,
        status ? (String(status) as any) : undefined,
      );
      res.success(products, 'Products fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getTicketTypesByProducts(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { product_ids } = req.query;
      const organization_id = req.user.data_scope.organization;

      if (!product_ids) {
        res.fail('product_ids is required');
        return;
      }

      // Parse product_ids - can be comma-separated string or array
      const productIdsArray = Array.isArray(product_ids)
        ? product_ids.map(id => Number(id))
        : String(product_ids)
            .split(',')
            .map(id => Number(id.trim()))
            .filter(id => !isNaN(id));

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
      next(error);
    }
  }

  async syncDetPerformanceData(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const performanceCode = req.body?.performance_code as string | undefined;

      const result = await productService.syncDetPerformanceData(
        organization_id,
        Number(id),
        performanceCode,
      );

      res.success(result, 'DET performance synced successfully');
    } catch (error) {
      next(error);
    }
  }

  async verifyDetPerformanceDateTime(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organization_id = req.user.data_scope.organization;
      const performanceCode = String(req.body?.performance_code ?? '');
      const startDateTime = String(req.body?.start_datetime ?? '');
      const endDateTime = String(req.body?.end_datetime ?? '');

      const result = await productDetService.verifyDetPerformanceDateTime(
        organization_id,
        performanceCode,
        startDateTime,
        endDateTime,
      );

      res.success(result, 'DET datetime verification completed');
    } catch (error) {
      next(error);
    }
  }

  async syncDetPerformanceBySchedule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organization_id = req.user.data_scope.organization;
      const scheduleId = Number(req.body?.schedule_id);
      const performanceCode = String(req.body?.performance_code ?? '');

      const result = await productDetService.syncDetPerformanceData(
        organization_id,
        scheduleId,
        performanceCode,
      );

      res.success(result, 'DET performance synced successfully');
    } catch (error) {
      next(error);
    }
  }

  async getProductDetPriceMapperByVoucher(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const voucherId = Number(req.query['voucher_id']);
      const result =
        await productDetService.getVoucherLinkedEventProductsResponse(voucherId);
      res.success(result, 'Voucher event products fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getProductDetPriceMapper(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const productId = Number(req.params['id']);
      const voucherIdRaw = req.query['voucher_id'];
      const voucherId =
        voucherIdRaw != null && String(voucherIdRaw).trim() !== ''
          ? Number(voucherIdRaw)
          : undefined;
      const result = await productDetService.getProductDetPriceMapperByProductId(
        productId,
        {
          voucherId:
            voucherId != null && Number.isFinite(voucherId) && voucherId > 0
              ? voucherId
              : undefined,
        },
      );
      res.success(result, 'DET price mapper fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateProductDetPriceMapper(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const productId = Number(req.params['id']);
      const result = await productDetService.updateProductDetPriceMapperByProductId(
        productId,
        req.body,
        req.user,
      );
      res.success(result, 'DET price mapper updated successfully');
    } catch (error) {
      next(error);
    }
  }
}
