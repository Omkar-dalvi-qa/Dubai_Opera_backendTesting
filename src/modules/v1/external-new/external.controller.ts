import { Response, NextFunction } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { ExternalService } from './external.service';
import { SeatLayoutService } from '@/modules/v1/dashboard/seat-layout/seat-layout.service';
import { BusinessUnitSettingService } from '@/modules/v1/dashboard/business-unit/business-unit-setting.service';
import { PaymentService } from '@/modules/v1/payment/payment.service';
import { CashCardService } from '@/modules/v1/cashcard/cashcard.service';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { AppError } from '@/middleware/errorHandler';
import type {
  ExternalApplyOfferPayload,
  ExternalBookPayload,
  ExternalCreateEventReservationPayload,
  ExternalRemoveVoucherPayload,
  ExternalScheduleDetail,
  ExternalProductScheduleBySlugResponse,
  ExternalReservePayload,
  ExternalPostCheckoutAddonsCheckoutPayload,
  ExternalPostCheckoutAddonsReservePayload,
  ExternalLoginOrganiserPayload,
} from './external.types';
import { prisma } from '@/config/prisma';

const externalService = new ExternalService();
const seatLayoutService = new SeatLayoutService();
const businessUnitSettingService = new BusinessUnitSettingService();
const paymentService = new PaymentService();
const cashCardService = new CashCardService();
const bookingService = new BookingService();

export class ExternalController {
  async getSeatLayoutPublic(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const p = req.params as { layout_chart_id?: string; event_config_id?: string };
      const layoutChartId = String(p.layout_chart_id ?? '').trim();
      const eventConfigId = Number(p.event_config_id);
      const q = req.query as { currency_code?: string };
      const currencyCode =
        q.currency_code != null && String(q.currency_code).trim() !== ''
          ? String(q.currency_code).trim()
          : null;

      const saleChannel = await prisma.sale_channel.findFirst({
        where: {
          is_deleted: false,
          is_active: true,
          code: 'THIRD_PARTY',
        },
        select: {
          id: true,
        },
      });

      const data = await seatLayoutService.getSeatLayoutPublic(
        layoutChartId,
        eventConfigId,
        saleChannel?.id ?? null,
        null,
        currencyCode,
      );
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /external/business-units/:business_unit_id/seat-layout-socket-policy?sale_channel_id=
   * No API key (same as get-seat-layout) so embedded seat UI can read policy.
   */
  async getSeatLayoutSocketPolicy(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const businessUnitId = Number((req.params as { business_unit_id?: string }).business_unit_id);
      const q = req.query as { sale_channel_id?: string };
      const saleChannelId =
        q.sale_channel_id != null && String(q.sale_channel_id).trim() !== ''
          ? Number(q.sale_channel_id)
          : null;
      const seat_layout_socket_enabled =
        await businessUnitSettingService.isSeatLayoutSocketEnabledForSaleChannel(
          businessUnitId,
          saleChannelId,
        );
      res.success({ seat_layout_socket_enabled }, 'Seat layout socket policy loaded');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /external/courses?business_unit_id= — list published courses for a business unit
   * Wrapper around CourseService.getCourses with distributor access checks.
   */
  async getCourses(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id } = req.query as unknown as { business_unit_id: string | number };
      const businessUnitIdNum = Number(business_unit_id);
      if (Number.isNaN(businessUnitIdNum) || businessUnitIdNum <= 0) {
        res.fail('business_unit_id must be a valid number');
        return;
      }

      console.log('businessUnitIdNum', businessUnitIdNum);
      const courses = await externalService.getCoursesForDistributor(req, businessUnitIdNum);
      res.success(courses, 'Courses fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /external/courses/:courseId — get a single published course by id
   * Wrapper around CourseService.getCourseById with distributor access checks.
   */
  async getCourseById(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { courseId } = req.params as { courseId: string };
      const id = Number(courseId);
      if (Number.isNaN(id) || id <= 0) {
        res.fail('courseId must be a valid number');
        return;
      }

      const course = await externalService.getCourseByIdForDistributor(req, id);
      res.success(course, 'Course fetched successfully');
    } catch (error) {
      if (error instanceof Error && error.message === 'Course not found') {
        res.fail('Course not found', 404);
        return;
      }
      next(error);
    }
  }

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
   * GET /external/products/:slug/schedules
   * Returns today's schedules and ticket pricing for a published SINGLE product slug.
   */
  async getProductScheduleBySlug(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = (await externalService.getProductScheduleBySlug(
        req,
      )) as ExternalProductScheduleBySlugResponse;
      res.success(data, 'Product schedules fetched successfully');
    } catch (error) {
      console.log('getProductScheduleBySlug error:', error);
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
   * GET /external/payment-modes — active payment modes for booking payloads.
   */
  async getPaymentModes(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const modes = await externalService.getPaymentModes(req);
      res.success(modes, 'Payment modes fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getCashCards(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const cards = await cashCardService.getCashCardsByUser(req.query);

      res.success(cards, 'Gift cards fetched successfully');
      return;
    } catch (error) {
      next(error);
    }
  }

  async getCashCardProducts(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const products = await externalService.getCashCardProductsForDistributor(req);
      res.success(products, 'Gift card products fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async verifyCashCardPin(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as {
        reservation_id: string;
        card_id?: number;
        card_number?: string;
        pin_code: string;
      };
      const hasCardId = payload.card_id != null && Number(payload.card_id) > 0;
      const cardNumber = String(payload.card_number ?? '').trim();
      const pinCode = String(payload.pin_code ?? '').trim();

      const card = await cashCardService.verifyCardPin({
        card_id: hasCardId ? Number(payload.card_id) : undefined,
        card_number: hasCardId ? undefined : cardNumber,
        pin_code: pinCode,
      });
      const reservation_adjustment = await bookingService.addGiftCardToReservation(
        payload.reservation_id,
        Number(card.id),
      );
      res.success(
        {
          card,
          reservation_adjustment,
        },
        'Gift card PIN verified successfully',
      );
    } catch (error) {
      next(error);
    }
  }

  async removeGiftCard(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as { reservation_id: string; card_id: number };
      const reservation_adjustment = await bookingService.removeGiftCardFromReservation(
        payload.reservation_id,
        Number(payload.card_id),
      );
      res.success(
        {
          reservation_adjustment,
        },
        'Gift card removed successfully',
      );
    } catch (error) {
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
  async reserve(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as ExternalReservePayload;
      const reservation = await externalService.reserve(req, payload);
      res.success(reservation, 'Reservation created successfully');
    } catch (error) {
      console.log('external reserve error:', error);
      next(error);
    }
  }

  async createCashCardReservation(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body as {
        reservation_id?: string;
        customer_name: string;
        email: string;
        phone: string;
        expiry_time?: string;
        items: Array<{ product_id: number; quantity: number }>;
      };
      const products = await externalService.getCashCardProductsForDistributor(req);
      const productById = new Map<number, any>(
        (Array.isArray(products) ? products : []).map((product: any) => [
          Number(product.id),
          product,
        ]),
      );
      const today = new Date().toISOString().slice(0, 10);
      const body: ExternalReservePayload & { reservation_id?: string } = {
        customer_name: payload.customer_name,
        email: payload.email,
        phone: payload.phone,
        expiry_time: payload.expiry_time,
        reservation_items: Array.isArray(payload.items)
          ? payload.items.map(item => {
              const product = productById.get(Number(item.product_id));
              if (!product) {
                throw new Error(`Product ${item.product_id} is not allowed for this distributor`);
              }
              const ticketClass = Array.isArray(product.tickets) ? product.tickets[0] : null;
              const ticketType =
                ticketClass && Array.isArray(ticketClass.types) ? ticketClass.types[0] : null;
              const scheduleId = Number(product.schedule_id);
              if (!ticketClass?.class_id || !ticketType?.type_id) {
                throw new Error(`Reservation setup is missing for product ${item.product_id}`);
              }
              return {
                date: today,
                category_id: null,
                product_id: Number(item.product_id),
                ticket_class: {
                  id: Number(ticketClass.class_id),
                  name: String(ticketClass.class_name ?? ''),
                },
                ticket_type: {
                  id: Number(ticketType.type_id),
                  name: String(ticketType.type_name ?? ''),
                },
                price: Number(ticketType.price ?? product.price ?? 0),
                selcted_addons: [],
                quantity: Number(item.quantity),
                schedule_id: Number.isFinite(scheduleId) ? scheduleId : null,
              };
            })
          : [],
      };
      if (payload.reservation_id != null) {
        body.reservation_id = payload.reservation_id;
      }
      req.body = body;
      const data = await externalService.reserve(req, body);
      const isUpdate = body.reservation_id != null && typeof body.reservation_id === 'string' && body.reservation_id.length > 0;
      res.success(
        data,
        isUpdate
          ? 'Cash card reservation updated successfully'
          : 'Cash card reservation created successfully',
      );
    } catch (error) {
      console.log('createCashCardReservation error:', error);
      next(error);
    }
  }

  async upsertEmaarCustomer(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body as {
        first_name: string;
        last_name: string;
        mobile: string;
        email: string;
        emaar_id: string;
      };
      const data = await externalService.upsertEmaarCustomer(req, payload);
      res.success(data, 'Emaar customer saved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getEmaarCartReservation(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const q = req.query as { emaar_id?: string; email?: string };
      const data = await externalService.getEmaarCartReservation(req, q);
      res.success(data, 'Cart reservation fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getEmaarBookedItems(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const q = req.query as { emaar_id?: string; email?: string };
      const data = await externalService.getEmaarBookedItems(req, q);
      res.success(data, 'Booked items fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create booking / transaction for external distributors
   * Wraps POS BookingService.createTransaction with external payload structure
   */
  async book(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as ExternalBookPayload;
      const transaction = await externalService.book(req, payload);
      res.success(transaction, 'Booking created successfully');
    } catch (error) {
      next(error);
    }
  }

  async releaseReservationSeats(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params as { reservation_id: string };
      const data = await externalService.releaseReservationSeats(req, reservation_id);
      res.success(data, 'Reservation seats released successfully');
    } catch (error) {
      next(error);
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
      next(error);
    }
  }

  /**
   * GET /external/book/:transaction_id/addons
   * Post-checkout add-ons for a paid booking (wraps POS getAddonsByOrderNumber).
   */
  async getAddonsByTransactionId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const result = await externalService.getAddonsByTransactionId(req, transactionIdNum);
      res.success(result, 'Addons fetched successfully');
    } catch (error) {
      console.log('external getAddonsByTransactionId error:', error);
      next(error);
    }
  }

  /**
   * POST /external/book/:transaction_id/addons/reserve
   * Preview post-checkout add-on totals (no new reservation).
   */
  async reservePostCheckoutAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const payload = req.body as ExternalPostCheckoutAddonsReservePayload;
      const result = await externalService.reservePostCheckoutAddons(
        req,
        transactionIdNum,
        payload,
      );
      res.success(result, 'Add-on amount calculated');
    } catch (error) {
      console.log('external reservePostCheckoutAddons error:', error);
      next(error);
    }
  }

  /**
   * POST /external/book/:transaction_id/addons/checkout
   * Pay for post-checkout add-ons; creates a supplemental transaction on the existing reservation.
   */
  async checkoutPostCheckoutAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const payload = req.body as ExternalPostCheckoutAddonsCheckoutPayload;
      const result = await externalService.checkoutPostCheckoutAddons(
        req,
        transactionIdNum,
        payload,
      );
      res.success(result, 'Add-ons paid and applied successfully');
    } catch (error) {
      console.log('external checkoutPostCheckoutAddons error:', error);
      next(error);
    }
  }

  async getTicketPdf(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const details = await externalService.getTicketPdf(req, transactionIdNum);
      res.success(details, 'Ticket PDF fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get addons for a reservation for external distributors
   * Wraps POS BookingService.getAddons
   */
  async getAddons(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params as unknown as { reservation_id: string };
      const addons = await externalService.getAddons(req, reservation_id);
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('external getAddons error:', error);
      next(error);
    }
  }

  async getReservationDetails(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params as unknown as { reservation_id: string };
      const reservation = await externalService.getReservationDetails(req, reservation_id);
      res.success(reservation, 'Reservation details fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /external/events/reservation/:reservation_id/addons
   * Event flow alias for getAddons; same distributor + expiry rules.
   */
  async getEventReservationAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params as unknown as { reservation_id: string };
      const addons = await externalService.getAddons(req, reservation_id);
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('external getEventReservationAddons error:', error);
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

  async getPosProducts(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { business_unit_id, date, category_id, product_type } = req.query as {
        business_unit_id: string;
        date?: string;
        category_id?: string;
        product_type?: 'PRODUCT' | 'COURSE';
      };

      const businessUnitIdNum = Number(business_unit_id);
      if (Number.isNaN(businessUnitIdNum) || businessUnitIdNum <= 0) {
        res.fail('business_unit_id must be a valid positive number');
        return;
      }

      const products = await externalService.getPosProductsForDistributor(
        req,
        businessUnitIdNum,
        date ? new Date(date) : new Date(),
        category_id ? Number(category_id) : null,
        product_type || null,
      );

      res.success(products, 'Products fetched successfully');
    } catch (error) {
      console.log('getPosProducts error:', error);
      next(error);
    }
  }

  async getTimeSlots(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { product_id, class_id, type_id, date } = req.query as {
        product_id: string;
        class_id: string;
        type_id: string;
        date: string;
      };

      const productIdNum = Number(product_id);
      const classIdNum = Number(class_id);
      const typeIdNum = Number(type_id);

      if (Number.isNaN(productIdNum) || productIdNum <= 0) {
        res.fail('product_id must be a valid positive number');
        return;
      }
      if (Number.isNaN(classIdNum) || classIdNum <= 0) {
        res.fail('class_id must be a valid positive number');
        return;
      }
      if (Number.isNaN(typeIdNum) || typeIdNum <= 0) {
        res.fail('type_id must be a valid positive number');
        return;
      }
      if (!date) {
        res.fail('date is required');
        return;
      }

      const result = await externalService.getTimeSlotsForDistributor(
        req,
        productIdNum,
        classIdNum,
        typeIdNum,
        date,
      );

      res.success(result, 'Time slots fetched successfully');
    } catch (error) {
      console.log('getTimeSlots error:', error);
      next(error);
    }
  }

  async getEvents(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getEventsForDistributor(req);
      res.success(data, 'Events fetched successfully');
    } catch (error) {
      console.log('getEvents error:', error);
      next(error);
    }
  }

  async searchEvents(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.searchEventsForDistributor(req);
      res.success(data, 'Events fetched successfully');
    } catch (error) {
      console.log('searchEvents error:', error);
      next(error);
    }
  }

  async getEventsByProductIds(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = await externalService.getEventsByProductIdsForDistributor(req);
      res.success(data, 'Events fetched successfully');
    } catch (error) {
      console.log('getEventsByProductIds error:', error);
      next(error);
    }
  }

  async getSeriesBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getSeriesBySlug(req);
      res.success(data, 'Series events fetched successfully');
    } catch (error) {
      console.log('getSeriesBySlug error:', error);
      next(error);
    }
  }

  async getEventBySlug(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const event = await externalService.getEventBySlugForDistributor(req, slug);
      res.success(event, 'Event fetched successfully');
    } catch (error) {
      console.log('getEventBySlug error:', error);
      next(error);
    }
  }

  async getEventSeasonList(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getEventSeasonList(req);
      res.success(data, 'Event seasons fetched successfully');
    } catch (error) {
      console.log('getEventSeasonList error:', error);
      next(error);
    }
  }

  async getEventSeriesList(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getEventSeriesList(req);
      res.success(data, 'Event series fetched successfully');
    } catch (error) {
      console.log('getEventSeriesList error:', error);
      next(error);
    }
  }

  async getEventCategories(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getEventCategories(req);
      res.success(data, 'categories fetched successfully');
    } catch (error) {
      console.log('getEventCategories error:', error);
      next(error);
    }
  }

  async getEventScreens(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getEventScreens(req);
      res.success(data, 'Event screens fetched successfully');
    } catch (error) {
      console.log('getEventScreens error:', error);
      next(error);
    }
  }

  async getEventSeatPrice(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await externalService.getEventSeatPrice(req);
      res.success(data, 'Event seat price fetched successfully');
    } catch (error) {
      console.log('getEventSeatPrice error:', error);
      next(error);
    }
  }

  async validateApplyOffer(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as ExternalApplyOfferPayload;
      req.body = body;
      const data = await externalService.validateApplyOffer(req);
      res.success(data, data.valid ? 'Offer validation passed' : 'Offer validation failed');
    } catch (error) {
      console.log('validateApplyOffer error:', error);
      next(error);
    }
  }

  async applyOffer(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as ExternalApplyOfferPayload;
      req.body = body;
      const data = await externalService.applyOffer(req);
      const message =
        data && typeof data === 'object' && (data as { mode?: string }).mode === 'preview'
          ? 'Offer pricing preview generated successfully'
          : 'Offer applied successfully';
      res.success(data, message);
    } catch (error) {
      console.log('applyOffer error:', error);
      next(error);
    }
  }

  async removeVoucher(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as ExternalRemoveVoucherPayload;
      req.body = body;
      const data = await externalService.removeVoucher(req);
      const message =
        data && typeof data === 'object' && (data as { mode?: string }).mode === 'preview'
          ? 'Offer removal preview (base pricing) generated successfully'
          : 'Voucher removed successfully';
      res.success(data, message);
    } catch (error) {
      console.log('removeVoucher error:', error);
      next(error);
    }
  }

  async createEventReservation(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const body = req.body as ExternalCreateEventReservationPayload;
      req.body = body;
      const data = await externalService.createEventReservation(req);
      const isUpdate = body.reservation_id != null && typeof body.reservation_id === 'string' && body.reservation_id.length > 0;
      res.success(
        data,
        isUpdate
          ? 'Event reservation updated successfully'
          : 'Event reservation created successfully',
      );
    } catch (error) {
      console.log('createEventReservation error:', error);
      next(error);
    }
  }

  async getEventBookingDetails(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const details = await externalService.getEventBookingDetails(req, transactionIdNum);
      res.success(details, 'Event booking details fetched successfully');
    } catch (error) {
      console.log('getEventBookingDetails error:', error);
      next(error);
    }
  }

  async getBookingDetailsByTransactionId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id, entity_type, entity_id } = req.params as {
        transaction_id: string;
        entity_type: string;
        entity_id: string;
      };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      console.log('transactionIdNum===>', req.params);
      console.log('entity_type===>', entity_type);
      console.log('entity_id===>', entity_id);

      const details = await externalService.getBookingDetailsByTransactionId(
        transactionIdNum,
        entity_type,
        Number(entity_id),
      );
      res.success(details, 'Booking details fetched successfully');
    } catch (error) {
      console.log('getBookingDetailsByTransactionId error:', error);
      next(error);
    }
  }

  async redeemBooking(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { transaction_id, business_unit_id, product_id, booking_ids } = req.body as {
        transaction_id: string;
        business_unit_id: string;
        product_id: string;
        booking_ids: number[];
      };
      const transactionIdNum = Number(transaction_id);
      if (Number.isNaN(transactionIdNum)) {
        res.fail('transaction_id must be a valid number');
        return;
      }

      const details = await externalService.redeemBooking(
        req,
        transactionIdNum,
        Number(business_unit_id),
        Number(product_id),
        booking_ids,
      );
      res.success(details, 'Bookings redeemed successfully');
    } catch (error) {
      console.log('redeemBooking error:', error);
      next(error);
    }
  }

  async createEventTransaction(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body as ExternalBookPayload;
      const transaction = await externalService.createEventTransaction(req, payload);
      res.success(transaction, 'Event transaction created successfully');
    } catch (error) {
      console.log('createEventTransaction error:', error);
      next(error);
    }
  }

  async loginOrganiser(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as ExternalLoginOrganiserPayload;
      const organiser = await externalService.loginOrganiser(req, payload);
      res.success(organiser, 'Organiser logged in successfully');
    } catch (error) {
      console.log('loginOrganiser error:', error);
      next(error);
    }
  }

  async getOrganiserEvents(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { limit, page, sort, search } = req.query as {
        limit?: number;
        page?: number;
        sort?: 'asc' | 'desc';
        search?: string;
      };
      const limitNum = limit != null ? Number(limit) : 10;
      const pageNum = page != null ? Number(page) : 1;
      const searchTrimmed =
        typeof search === 'string' && search.trim() !== '' ? search.trim() : undefined;
      const events = await externalService.getOrganiserEvents(
        req,
        Number.isFinite(limitNum) && limitNum > 0 ? limitNum : 10,
        Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1,
        sort === 'desc' ? 'desc' : 'asc',
        searchTrimmed,
      );
      res.success(events, 'Organiser events fetched successfully');
    } catch (error) {
      console.log('getOrganiserEvents error:', error);
      next(error);
    }
  }

  async getOrganiserAnalyticsEventById(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { event_id } = req.params as { event_id: string };
      const { date_from, date_to, limit, page, sort, search } = req.query as {
        date_from?: string;
        date_to?: string;
        limit: string;
        page: string;
        sort: 'asc' | 'desc';
        search?: string;
      };
      const eventIdNum = Number(event_id);
      if (Number.isNaN(eventIdNum)) {
        res.fail('event_id must be a valid number');
        return;
      }
      const limitNum = limit != null && limit !== '' ? Number(limit) : 10;
      const pageNum = page != null && page !== '' ? Number(page) : 1;
      const searchTrimmed =
        typeof search === 'string' && search.trim() !== '' ? search.trim() : undefined;
      const analytics = await externalService.getOrganiserAnalyticsEventById(
        req,
        eventIdNum,
        date_from,
        date_to,
        Number.isFinite(limitNum) ? limitNum : 10,
        Number.isFinite(pageNum) ? pageNum : 1,
        sort === 'desc' ? 'desc' : 'asc',
        searchTrimmed,
      );
      res.success(analytics, 'Organiser analytics event fetched successfully');
    } catch (error) {
      console.log('getOrganiserAnalyticsEventById error:', error);
      next(error);
    }
  }

  async getOrganiserEventDetailById(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { event_id } = req.params as { event_id: string };
      const { date_from, date_to } = req.query as {
        date_from?: string;
        date_to?: string;
      };
      const eventIdNum = Number(event_id);
      if (Number.isNaN(eventIdNum)) {
        res.fail('event_id must be a valid number');
        return;
      }

      const eventDetail = await externalService.getOrganiserEventDetailById(
        req,
        eventIdNum,
        date_from,
        date_to,
      );
      res.success(eventDetail, 'Organiser event detail fetched successfully');
    } catch (error) {
      console.log('getOrganiserEventDetailById error:', error);
      next(error);
    }
  }

  async getEventListForBlogCMS(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = await externalService.getEventListForBlogCMS(req);
      res.success(data, 'Event list fetched successfully');
    } catch (error) {
      console.log('getEventListForBlogCMS error:', error);
      next(error);
    }
  }

  async upgPayment(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const reservationId = String(req.params['reservation_id'] ?? '');
      if (!reservationId || typeof reservationId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)) {
        res.fail('reservation_id must be a valid number', 400);
        return;
      }
      if (!req.body?.payment_mode_id) {
        res.fail('payment_mode_id is required', 400);
        return;
      }
      const distributorId = req.distributor?.id;
      if (!distributorId) {
        throw new AppError('Unauthorized', 401);
      }
      const data = await paymentService.upgPaymentForReservation(req, reservationId, {
        customer_name: (req.body as any)?.customer_name,
        email: (req.body as any)?.email,
        phone: (req.body as any)?.phone,
        payment_mode_id: req.body?.payment_mode_id,
        user_id: distributorId,
        encrypted_card: (req.body as any)?.encrypted_upg ?? (req.body as any)?.encrypted_card,
        channel: 'web',
      });
      res.success(data, 'Payment initiated');
    } catch (error) {
      next(error);
    }
  }
}
