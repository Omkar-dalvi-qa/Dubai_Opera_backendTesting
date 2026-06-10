import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { PaymentService } from '@/modules/v1/payment/payment.service';
import { NextFunction, Response } from 'express';

const bookingService = new BookingService();
const paymentService = new PaymentService();

export class BookingController {
  async upsertReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body;
      // const saleChannelId = req.posSession?.sale_channel_id;
      // if (saleChannelId == null || !Number.isFinite(Number(saleChannelId)) || Number(saleChannelId) <= 0) {
      //   res.fail('POS sale channel not found. Contact administrator.', 403, {
      //     code: 'POS_SALE_CHANNEL_NOT_FOUND',
      //   });
      //   return;
      // }
      // const reservation = await bookingService.upsertReservation(req.user, payload, {
      //   sale_channel_id: Number(saleChannelId),
      //   organization_id: req.user!.data_scope.organization,
      //   pos_user_id: req.user!.id,
      //   pos_user_name: `${req.user!.first_name || ''} ${req.user!.last_name || ''}`.trim(),
      // });
      const finalPayload = {
        ...payload,
        sale_channel_id: Number(req.posSession?.sale_channel_id),
      };
      const reservation = await bookingService.upsertReservation(req.user, finalPayload);
      res.success(reservation, 'Reservation created successfully');
    } catch (error) {
      console.log('upsertReservation error:', error);
      next(error);
    }
  }
  async holdReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.holdReservation(req.user, String(id ?? ''));
      res.success(reservation, 'Reservation held successfully');
    } catch (error) {
      console.log('holdReservation error:', error);
      next(error);
    }
  }

  async activateReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.activateReservation(String(id ?? ''));
      res.success(reservation, 'Reservation activated successfully');
    } catch (error) {
      console.log('activateReservation error:', error);
      next(error);
    }
  }

  async cancelReservation(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const reservation = await bookingService.cancelReservation(String(id ?? ''));
      res.success(reservation, 'Reservation cancelled successfully');
    } catch (error) {
      console.log('cancelReservation error:', error);
      next(error);
    }
  }

  async createTransaction(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const payload = req.body;
      const transaction = await bookingService.createTransaction(
        req.user,
        String(reservation_id ?? ''),
        payload,
      );
      res.success(transaction, 'Transaction created successfully');
    } catch (error) {
      console.log('createTransaction error:', error);
      next(error);
    }
  }

  async listSplitPayments(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const rows = await bookingService.listSplitPaymentsForReservation(
        req.user,
        String(reservation_id ?? ''),
      );
      res.success(rows, 'Split payments fetched successfully');
    } catch (error) {
      console.log('listSplitPayments error:', error);
      next(error);
    }
  }

  async registerSplitPayment(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const transaction = await bookingService.registerSplitPayment(
        req.user,
        String(reservation_id ?? ''),
        req.body,
      );
      res.success(transaction, 'Split payment recorded successfully');
    } catch (error) {
      console.log('registerSplitPayment error:', error);
      next(error);
    }
  }

  async finalizeSplitCheckout(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const result = await bookingService.finalizeSplitCheckout(
        req.user,
        String(reservation_id ?? ''),
        req.body,
      );
      res.success(result, 'Split checkout completed successfully');
    } catch (error) {
      console.log('finalizeSplitCheckout error:', error);
      next(error);
    }
  }

  async updateReservationGiftCardAdjustment(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const result = await bookingService.updateReservationGiftCardAdjustment(
        String(id ?? ''),
        req.body,
      );
      res.success(result, 'Reservation gift card adjustment updated');
    } catch (error) {
      console.log('updateReservationGiftCardAdjustment error:', error);
      next(error);
    }
  }

  async getBookingDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const transaction = await bookingService.getBookingDetails(String(order_number));
      res.success(transaction, 'Transaction details fetched successfully');
    } catch (error) {
      console.log('getBookingDetails error:', error);
      next(error);
    }
  }

  async getTransactionByOrderNumber(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const transaction = await bookingService.getTransactionByOrderNumber(
        req.user,
        String(order_number ?? ''),
      );
      res.success(transaction, 'Transaction summary fetched successfully');
    } catch (error) {
      console.log('getTransactionByOrderNumberSummary error:', error);
      next(error);
    }
  }

  async previewEventSeatSwap(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.previewEventSeatSwap(
        req.user,
        String(order_number),
        req.body,
        req.posSession?.sale_channel_id ?? null,
      );
      res.success(result, 'Swap price preview');
    } catch (error) {
      console.log('previewEventSeatSwap error:', error);
      next(error);
    }
  }

  async swapEventSeats(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.swapEventSeats(
        req.user,
        String(order_number),
        req.body,
        req.posSession?.sale_channel_id ?? null,
      );
      res.success(result, 'Seats swapped successfully');
    } catch (error) {
      console.log('swapEventSeats error:', error);
      next(error);
    }
  }

  async previewPartialCancelEventSeats(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.previewPartialCancelEventSeats(
        req.user,
        String(order_number),
        req.body,
      );
      res.success(result, 'Partial cancel preview');
    } catch (error) {
      console.log('previewPartialCancelEventSeats error:', error);
      next(error);
    }
  }

  async partialCancelEventSeats(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.partialCancelEventSeats(
        req.user,
        String(order_number),
        req.body,
      );
      res.success(result, 'Partial cancellation applied');
    } catch (error) {
      console.log('partialCancelEventSeats error:', error);
      next(error);
    }
  }

  async getAddons(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const addons = await bookingService.getAddons(String(reservation_id ?? ''));
      res.success(addons, 'Addons fetched successfully');
    } catch (error) {
      console.log('getAddons error:', error);
      next(error);
    }
  }

  async getAddonsByOrderNumber(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.getAddonsByOrderNumber(String(order_number ?? ''));
      res.success(result, 'Addons fetched successfully');
    } catch (error) {
      console.log('getAddonsByOrderNumber error:', error);
      next(error);
    }
  }

  async reservePostCheckoutAddons(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.reservePostCheckoutAddons(
        String(order_number ?? ''),
        req.body,
      );
      res.success(result, 'Add-on amount calculated');
    } catch (error) {
      console.log('reservePostCheckoutAddons error:', error);
      next(error);
    }
  }

  async checkoutPostCheckoutAddons(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const result = await bookingService.checkoutPostCheckoutAddons(
        req.user,
        String(order_number ?? ''),
        req.body,
      );
      res.success(result, 'Add-ons paid and applied successfully');
    } catch (error) {
      console.log('checkoutPostCheckoutAddons error:', error);
      next(error);
    }
  }

  async voidTransaction(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const payload = req.body;
      const transaction = await bookingService.voidTransaction(
        String(order_number),
        req.user,
        payload,
      );
      res.success(transaction, 'Transaction voided successfully');
    } catch (error) {
      console.log('voidTransaction error:', error);
      next(error);
    }
  }

  async getAllTransactionDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = {
        ...req.query,
        selected_tab: req.params['selected_tab'] ?? req.query['selected_tab'],
      };
      const transaction = await bookingService.getAllTransactionsDetails(req.user, query);
      res.success(transaction, 'Transaction details fetched successfully');
    } catch (error) {
      console.log('getTransactionDetails error:', error);
      next(error);
    }
  }

  async getAllReservationDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = {
        ...req.query,
        selected_tab: req.params['selected_tab'] ?? req.query['selected_tab'],
      };
      const reservation = await bookingService.getAllReservationDetails(req.user, query);
      res.success(reservation, 'Reservation details fetched successfully');
    } catch (error) {
      console.log('getAllReservationDetails error:', error);
      next(error);
    }
  }

  async getReservationById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const reservation = await bookingService.getReservationById(
        String(reservation_id ?? ''),
        req.user,
      );
      res.success(reservation, 'Reservation found successfully');
    } catch (error) {
      console.log('getReservationById error:', error);
      next(error);
    }
  }

  /** POS helper route: calls main payment UPG initiate for a reservation. */
  async upgPayment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const rid = String(reservation_id ?? '').trim();
      if (
        !rid ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rid ?? ''))
      ) {
        res.fail('reservation_id must be a valid UUID', 400);
        return;
      }
      if (!req.user?.id) {
        res.fail('user_id is required', 400);
        return;
      }
      const body = req.body as Record<string, unknown>;
      const pmRaw = body?.['payment_mode_id'];
      const payment_mode_id = Number(pmRaw);
      if (!Number.isFinite(payment_mode_id) || payment_mode_id <= 0) {
        res.fail('payment_mode_id is required', 400);
        return;
      }
      const splitRaw = body?.['split_leg_amount'];
      const split_leg_amount =
        splitRaw != null && String(splitRaw).trim() !== '' && Number.isFinite(Number(splitRaw))
          ? Number(splitRaw)
          : undefined;
      const currencyRaw = body?.['currency_id'];
      const currency_id =
        currencyRaw != null &&
        String(currencyRaw).trim() !== '' &&
        Number.isFinite(Number(currencyRaw))
          ? Number(currencyRaw)
          : undefined;
      const data = await paymentService.upgPaymentForReservation(req, rid, {
        customer_name: body?.['customer_name'] as string | undefined,
        email: body?.['email'] as string | undefined,
        phone: body?.['phone'] as string | undefined,
        payment_mode_id,
        user_id: req.user.id,
        encrypted_card: (body?.['encrypted_upg'] ?? body?.['encrypted_card']) as string | undefined,
        channel: 'pos',
        split_leg_amount,
        receiver_notes: body?.['receiver_notes'] as string | undefined,
        payment_notes: body?.['payment_notes'] as string | undefined,
        sale_notes: body?.['sale_notes'] as string | undefined,
        staff_notes: body?.['staff_notes'] as string | undefined,
        currency_id: currency_id != null && currency_id > 0 ? currency_id : undefined,
      });
      res.success(data, 'Payment initiated');
    } catch (error) {
      console.log('upgPaymentByReservationId error:', error);
      next(error);
    }
  }

  async payLater(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reservation_id } = req.params;
      const rid = String(reservation_id ?? '').trim();
      if (
        !rid ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rid ?? ''))
      ) {
        res.fail('reservation_id must be a valid UUID', 400);
        return;
      }
      if (!req.body?.payment_mode_id) {
        res.fail('payment_mode_id is required', 400);
        return;
      }
      if (!req.user?.id) {
        res.fail('user_id is required', 400);
        return;
      }
      const data = await paymentService.payLaterForReservation(req, rid, {
        customer_name: (req.body as any)?.customer_name,
        email: (req.body as any)?.email,
        phone: (req.body as any)?.phone,
        payment_mode_id: req.body?.payment_mode_id,
        user_id: req.user.id,
      });
      res.success(data, 'Pay later link sent');
    } catch (error) {
      console.log('payLaterByReservationId error:', error);
      next(error);
    }
  }

  async sendBookingConfirmationEmail(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const email = String(req.body?.email ?? '').trim();
      await bookingService.sendBookingConfirmationEmail(String(order_number ?? ''), email);
      res.success(null, 'Booking confirmation email sent successfully');
    } catch (error) {
      console.log('sendBookingConfirmationEmail error:', error);
      next(error);
    }
  }

  async getVoidReason(
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const reasons = await bookingService.getVoidReason();
      res.success(reasons, 'Void reasons fetched successfully');
    } catch (error) {
      console.log('getVoidReason error:', error);
      next(error);
    }
  }
}
