import { prisma } from '@/config/prisma';
import { RedeemBookingsPayload } from './scanner.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { product_type } from '@prisma/client';
import { AppError } from '@/middleware/errorHandler';
import { DateTime } from 'luxon';

export class ScannerService {
  async getBookingDetails(req: AuthenticatedRequest, transaction_id:number) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    const transactionId = transaction_id;

    const booking_record = await prisma.booking_record.findMany({
      where: {
        transaction_id: transactionId,
        is_deleted: false,
        is_active: true,
        product_type: product_type.EVENT,
      },
    });

    if (!booking_record || booking_record.length === 0) {
      throw new AppError('Booking record not found', 404);
    }

    console.log('booking_record===>', booking_record);

    const grouped = booking_record.reduce((acc: any[], item) => {
      // find existing product group
      let product = acc.find(p => p.product_id === item.product_id);

      if (!product) {
        product = {
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: 0,
          tickets: [],
        };
        acc.push(product);
      }

      // increment total quantity
      product.quantity += item.quantity ?? 1;

      // push ticket
      product.tickets.push({
        booking_id: item.id,
        // schedule
        schedule_id: item.schedule_id,
        schedule_date: item.schedule_date
          ? DateTime.fromJSDate(item.schedule_date).toFormat('dd-MM-yyyy')
          : null,

        schedule_start: item.schedule_start
          ? DateTime.fromJSDate(item.schedule_start).toFormat('HH:mm')
          : null,

        schedule_end: item.schedule_end
          ? DateTime.fromJSDate(item.schedule_end).toFormat('HH:mm')
          : null,

        // ticket info
        ticket_class_id: item.ticket_class_id,
        ticket_class_name: item.ticket_class_name,
        ticket_type_id: item.ticket_type_id,
        ticket_type_name: item.ticket_type_name,

        // seat
        seat_id: item.seat_id,
        seat_name: item.seat_name,
        seat_number: item.seat_number,
        zone_name: item.zone_name,
        gate_name: item.gate_name,

        // customer info
        customer_name: item.customer_name,
        customer_email: item.customer_email,
        customer_phone: item.customer_phone,

        // booking info
        booking_status: item.booking_status,
        is_redeemed: item.is_redeemed,
        redeemed_at: item.redeemed_at,
      });

      return acc;
    }, []);

    console.log('grouped===>', grouped);

    return grouped;
  }
  async redeemBookings(req: AuthenticatedRequest) {
    if (!req.user) {
      throw new Error('User not authenticated');
    }

    const payload = req.body as RedeemBookingsPayload;

    const booking_record = await prisma.booking_record.findMany({
      where: {
        transaction_id: payload.transaction_id,
        business_unit_id: payload.business_unit_id,
        product_id: payload.product_id,
        is_deleted: false,
        is_active: true,
        id: { in: payload.booking_ids },
      },
    });

    if (booking_record.length === 0) {
      throw new Error('Booking records not found');
    }

    if (booking_record.length !== payload.booking_ids.length) {
      throw new Error('Some booking records not found');
    }

    await prisma.booking_record.updateMany({
      where: {
        id: { in: payload.booking_ids },
      },
      data: { is_redeemed: true, redeemed_at: new Date() },
    });

    return {
      success: true,
      message: 'Bookings redeemed successfully',
      data: booking_record,
    };
  }
}
