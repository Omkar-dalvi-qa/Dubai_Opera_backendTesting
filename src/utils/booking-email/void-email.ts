import { prisma } from '@/config/prisma';
import { emailService } from '@/utils/email.service';
import ejs from 'ejs';
import { readFile } from 'fs/promises';
import path from 'path';
import { GroupedEventProductInfo } from './types';
import { emailAssets } from './assests';
import { normalizeProductType, groupBookingEventProductInfo } from './utils';

async function buildBookingVoidEmailHtml(args: {
  customerName: string;
  orderNumber: string;
  currency: string;
  refundedAmount?: number;
  eventProductInfo?: GroupedEventProductInfo[];
}): Promise<string> {
  const templatePath = path.join(
    process.cwd(),
    'src',
    'templates',
    'booking-void.event.ejs',
  );

  const templateData: Record<string, unknown> = {
    customerName: args.customerName,
    orderNumber: args.orderNumber,
    currency: args.currency,
    eventProductInfo: args.eventProductInfo ?? [],
    refundedAmount: args.refundedAmount,
    assets: {
      ...emailAssets,
      emailBanner: emailAssets.emailBanner,
    },
  };

  try {
    const template = await readFile(templatePath, 'utf8');
    if (template.trim()) {
      return ejs.render(template, templateData, { filename: templatePath });
    }
  } catch (err) {
    console.error('EJS render error (void email):', err);
  }

  return `
    <html><body>
      <h2>Booking Cancelled</h2>
      <p>Hi ${args.customerName || 'Customer'},</p>
      <p>Your booking has been cancelled.</p>
      <p>Booking Ref: ${args.orderNumber}</p>
      <p>Refund Amount: ${args.currency} ${args.refundedAmount?.toFixed(2)}</p>
    </body></html>
  `;
}

export async function sendBookingVoidEmail(
  orderNumber: string,
  emailSubject: string,
): Promise<void> {
  const reservation = await prisma.reservation.findFirst({
    where: { order_number: orderNumber, is_deleted: false },
    select: {
      id: true,
      order_number: true,
      email: true,
      grand_total: true,
      customer: { select: { email: true } },
      reservation_items: {
        select: { product_type: true },
      },
    },
  });

  if (!reservation) return;

  const reservationId = reservation.id;
  const bookingRef = String(reservation.order_number ?? '').trim();
  const toEmail = reservation.customer?.email || reservation.email || '';

  if (!toEmail) return;

  const allBookingRecords = await prisma.booking_record.findMany({
    where: {
      reservation_id: reservationId,
      is_deleted: false,
    },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      product_id: true,
      product_name: true,
      product_type: true,
      customer_name: true,
      customer_email: true,
      currency_code: true,
      schedule_date: true,
      schedule_start: true,
      zone_name: true,
      gate_name: true,
      screen_name: true,
      event_thumbnail_url: true,
      total_price: true,
      quantity: true,
      sub_total: true,
      ticket_class_name: true,
      ticket_type_name: true,
      seat_name: true,
      seat_number: true,
      tax_amount: true,
      tax_type_names: true,
      tax_natures: true,
      tax_values: true,
      tax_amounts: true,
      unit_price: true,
      order_number: true,
      event_organiser_name: true,
      is_addon_purchased: true,
      reservation_item_id: true,
    },
  });

  if (!allBookingRecords.length) return;

  const currency = allBookingRecords[0]?.currency_code || '';
  const refundedAmount = Number(reservation.grand_total ?? 0);

  const groupedBookings = new Map<string, typeof allBookingRecords>();

  for (const record of allBookingRecords) {
    const normalizedType = normalizeProductType(record.product_type);
    const key = `${normalizedType}-${record.product_id}`;

    if (!groupedBookings.has(key)) {
      groupedBookings.set(key, []);
    }

    groupedBookings.get(key)!.push(record);
  }

  for (const [, records] of groupedBookings) {
    const type = normalizeProductType(records[0]?.product_type);

    if (type !== 'EVENT') continue;

    const customerName =
      String(records[0]?.customer_name ?? '').trim() || 'Customer';

    // only take products, ignore groupedAddons
    const { products: eventProductInfo } =
      await groupBookingEventProductInfo(records as any);

    const html = await buildBookingVoidEmailHtml({
      customerName,
      orderNumber: bookingRef,
      currency,
      refundedAmount,
      eventProductInfo,
    });

    if (html) {
      await emailService.sendEmail({
        to: toEmail,
        subject: `${emailSubject} - #${bookingRef}`,
        html,
        attachments: [],
      });
    }
  }

  await prisma.reservation.update({
    where: { id: reservationId },
    data: { email_sent: true },
  });
}