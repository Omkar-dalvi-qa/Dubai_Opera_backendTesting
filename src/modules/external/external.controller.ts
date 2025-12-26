import { Response, NextFunction } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { ExternalService } from './external.service';
import type {
  ExternalBookPayload,
  ExternalScheduleDetail,
  ExternalReservePayload,
} from './external.types';

const externalService = new ExternalService();

export class ExternalController {
  /**
   * Get all products accessible to the distributor
   * Filtered by distributor settings (business_unit_id, product_id, sale_channel_id)
   */
  async getProducts(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { data, total } = await externalService.getProductsForDistributor(req);
      res.success({ data, total }, 'Products fetched successfully');
    } catch (error) {
      console.log('getProducts error:', error);
      next(error);
    }
  }

  /**
   * Get products by business unit
   * Filtered by distributor settings
   */
  async getProductsByBusinessUnit(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { business_unit_id } = req.params as { business_unit_id: string };
      const { data, total } = await externalService.getProductsByBusinessUnitForDistributor(
        req,
        Number(business_unit_id),
      );
      res.success({ data, total }, 'Products fetched successfully');
    } catch (error) {
      console.log('getProductsByBusinessUnit error:', error);
      next(error);
    }
  }

  /**
   * Get all schedules accessible to the distributor
   * Filtered by distributor settings (business_unit_id, product_id, sale_channel_id)
   * If product_id and date are provided as query params, returns detailed schedule with nested structure
   */
  async getAllSchedules(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { product_id, date } = req.query;

      // If product_id and date are provided, return detailed schedule
      if (product_id && date) {
        const productIdNum = Number(product_id);
        const dateStr = date as string;

        if (Number.isNaN(productIdNum) || !dateStr) {
          res.fail('product_id must be a valid number and date must be provided');
          return;
        }

        const detail = await externalService.getScheduleDetailByDateProductId(
          req,
          dateStr,
          productIdNum,
        );

        if (!detail) {
          res.fail('Schedule not found for given date and product_id', 404);
          return;
        }

        res.success(detail, 'Schedule fetched successfully');
        return;
      }

      // Otherwise, return list of schedules
      const { data } = await externalService.getAllSchedulesForDistributor(req);
      // For external API: return data as array (multi-product)
      res.success(data, 'Schedules fetched successfully');
    } catch (error) {
      console.log('getAllSchedules error:', error);
      next(error);
    }
  }

  /**
   * Get all business units accessible to the distributor
   * Filtered by distributor settings (only returns business units assigned to the distributor)
   */
  async getBusinessUnits(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { data, total } = await externalService.getBusinessUnitsForDistributor(req);
      res.success({ data, total }, 'Business units fetched successfully');
    } catch (error) {
      console.log('getBusinessUnits error:', error);
      next(error);
    }
  }

  /**
   * Get detailed schedule (with ticket types/classes) by date and product id
   */
  async getScheduleByDateProductId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { date, product_id } = req.params;

      const productIdNum = Number(product_id);
      if (!date || Number.isNaN(productIdNum)) {
        res.fail('date and valid product_id are required');
        return;
      }

      const detail = await externalService.getScheduleDetailByDateProductId(
        req,
        date,
        productIdNum,
      );

      if (!detail) {
        res.fail('Schedule not found for given date and product_id', 404);
        return;
      }

      res.success(detail as ExternalScheduleDetail, 'Schedule fetched successfully');
    } catch (error) {
      console.log('getScheduleByDateProductId error:', error);
      next(error);
    }
  }

  /**
   * Create / update reservation for external distributors
   * Wraps POS BookingService.upsertReservation with external payload structure
   */
  async reserve(req: ExternalRequest, res: Response, _next: NextFunction): Promise<void> {
    try {
      const payload = req.body as ExternalReservePayload;
      const reservation = await externalService.reserve(req, payload);
      res.success(reservation, 'Reservation created successfully');
    } catch (error) {
      console.log('external reserve error:', error);
      // Fallback to standard JSON response to avoid relying on res.fail in error middleware chain
      res.status(400).json({
        success: false,
        message: (error as Error).message || 'Failed to create reservation',
        data: null,
      });
    }
  }

  /**
   * Create booking / transaction for external distributors
   * Wraps POS BookingService.createTransaction with external payload structure
   */
  async book(req: ExternalRequest, res: Response, _next: NextFunction): Promise<void> {
    try {
      const payload = req.body as ExternalBookPayload;
      const transaction = await externalService.book(req, payload);
      res.success(transaction, 'Booking created successfully');
    } catch (error) {
      console.log('external book error:', error);
      res.status(400).json({
        success: false,
        message: (error as Error).message || 'Failed to create booking',
        data: null,
      });
    }
  }

  /**
   * Get booking details for external distributors
   * Wraps POS BookingService.getBookingDetails
   */
  async getBookingDetails(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const details = await externalService.getBookingDetails(req, transactionIdNum);
      res.success(details, 'Booking details fetched successfully');
    } catch (error) {
      console.log('external getBookingDetails error:', error);
      next(error);
    }
  }

  /**
   * Get addons for a reservation for external distributors
   * Wraps POS BookingService.getAddons
   */
  async getAddons(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params as { reservation_id: string };
      const reservationIdNum = Number(reservation_id);
      if (Number.isNaN(reservationIdNum)) {
        res.fail('reservation_id must be a valid number');
        return;
      }

      const addons = await externalService.getAddons(req, reservationIdNum);
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('external getAddons error:', error);
      next(error);
    }
  }

  /**
   * Get addons for a product for external distributors
   * Returns addons grouped by schedules based on product_id
   */
  async getAddonsByProductId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { product_id } = req.params as { product_id: string };
      const productIdNum = Number(product_id);
      if (Number.isNaN(productIdNum)) {
        res.fail('product_id must be a valid number');
        return;
      }

      const addons = await externalService.getAddonsByProductId(req, productIdNum);
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('external getAddonsByProductId error:', error);
      next(error);
    }
  }
}
