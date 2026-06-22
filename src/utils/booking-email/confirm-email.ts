import { prisma } from '@/config/prisma';
import { emailService } from '@/utils/email.service';
import ejs from 'ejs';
import moment from 'moment';
import { readFile } from 'fs/promises';
import path from 'path';
import { email_resend_reason, product_type, reservation_status } from '@prisma/client';

import {
  EventBookingRecordEmailRow,
  SingleBookingRecordEmailRow,
  GroupedEventProductInfo,
  GroupedSingleProductInfo,
  CashCardEmailInfo,
  GroupedAddon,
} from './types';

import {
  normalizeProductType,
  resolveBookedEmailTemplateFile,
  groupBookingEventProductInfo,
  groupBookingSingleProductInfo,
  buildTaxBreakdown,
} from './utils';

import { emailAssets } from './assests';

function resolveDetStatusForEmail(
  records: Array<{ det_status?: string | null }>,
): string {
  if (
    records.some(
      (record) => record.det_status === 'DET' || record.det_status === 'DET_PROGRESS',
    )
  ) {
    return 'DET';
  }
  return String(records[0]?.det_status ?? 'NON_DET');
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML builder
// ─────────────────────────────────────────────────────────────────────────────

async function buildBookingConfirmedEmailHtml(args: {
  customerName: string;
  bookingRef: string;
  amount?: number;
  tax: string;
  currency: string;
  paymentDate: string;
  productType: string;
  eventProductInfo?: GroupedEventProductInfo[];
  singleProductInfo?: GroupedSingleProductInfo[];
  groupedAddons?: GroupedAddon[];
  taxBreakdown?: Array<{ name: string; nature: string; value: string; amount: string }>;
  cashCards?: CashCardEmailInfo[];
  giftCardApplied?: boolean;
  giftCardAmount?: string;
  offerApplied?: boolean;
  offerDiscountAmount?: number;
  detStatus?: string | null;
}): Promise<string> {
  const templateFileName = resolveBookedEmailTemplateFile(args.productType);
  let templatePath: string | null = null;
  if (templateFileName) {
    templatePath = path.join(process.cwd(), 'src', 'templates', templateFileName);
  }

  let templateData: Record<string, unknown> = {};

  if (args.productType === 'CASH_CARD' && args.cashCards && args.cashCards.length > 0) {
    templateData = {
      name: args.cashCards[0]?.name || args.customerName,
      cards: args.cashCards,
      currency: args.currency,
      bookingRef: args.bookingRef,
      emailBanner: emailAssets.emailBanner,
    };
  } else if (args.productType === 'EVENT') {
    templateData = {
      customerName: args.customerName,
      bookingRef: args.bookingRef,
      amount: args.amount,
      tax: args.tax,
      currency: args.currency,
      paymentDate: args.paymentDate,
      taxBreakdown: args.taxBreakdown ?? [],
      showTitle: 'Booking Confirmed',
      showDateTime: args.paymentDate,
      ticketSummary: 'Tickets',
      eventProductInfo: args.eventProductInfo,
      groupedAddons: args.groupedAddons ?? [],
      giftCardApplied: args.giftCardApplied,
      giftCardAmount: args.giftCardAmount,
      offerApplied: args.offerApplied,
      offerDiscountAmount: args.offerDiscountAmount,
      detStatus: args.detStatus ?? null,
      emailBanner: emailAssets.emailBanner,
    };
  } else if (args.productType === 'SINGLE') {
    templateData = {
      customerName: args.customerName,
      bookingRef: args.bookingRef,
      amount: args.amount,
      tax: args.tax,
      currency: args.currency,
      paymentDate: args.paymentDate,
      singleProductInfo: args.singleProductInfo,
      groupedAddons: args.groupedAddons ?? [],
      taxBreakdown: args.taxBreakdown ?? [],
      giftCardApplied: args.giftCardApplied,
      giftCardAmount: args.giftCardAmount,
      offerApplied: args.offerApplied,
      offerDiscountAmount: args.offerDiscountAmount,
      detStatus: args.detStatus ?? null,
      emailBanner: emailAssets.emailBanner,
    };
  }

  if (!templateData || Object.keys(templateData).length === 0) {
    templateData = {
      customerName: args.customerName,
      bookingRef: args.bookingRef,
      amount: args.amount,
      tax: args.tax,
      currency: args.currency,
      paymentDate: args.paymentDate,
      taxBreakdown: args.taxBreakdown ?? [],
      emailBanner: emailAssets.emailBanner,
    };
  }

  try {
    if (templatePath) {
      const template = await readFile(templatePath, 'utf8');
      if (template.trim().length > 0) {
        return ejs.render(template, templateData, { filename: templatePath });
      }
    }
  } catch (err) {
    console.error('EJS render error:', err);
  }

  // Fallback plain HTML
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Booking Confirmed</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 640px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #f7f7f7; border-radius: 8px; padding: 24px;">
          <h2 style="margin: 0 0 12px;">Booking Confirmed</h2>
          <p style="margin: 0 0 16px;">Hi ${args.customerName || 'Customer'},</p>
          <p style="margin: 0 0 10px;">Your booking has been confirmed successfully.</p>
          <p style="margin: 0 0 6px;"><strong>Booking Ref:</strong> ${args.bookingRef}</p>
          <p style="margin: 0 0 6px;"><strong>Amount Paid:</strong> ${args.currency} ${args.amount}</p>
          <p style="margin: 0 0 16px;"><strong>Payment Date:</strong> ${args.paymentDate}</p>
        </div>
      </body>
    </html>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main export
// ─────────────────────────────────────────────────────────────────────────────

export type SendBookingConfirmedEmailOptions = {
  /** Override recipient (e.g. POS manual resend). */
  toEmail?: string;
  /** Send even when reservation.email_sent is already true. */
  forceResend?: boolean;
};

export async function sendBookingConfirmedEmail(
  orderNumber: string,
  options?: SendBookingConfirmedEmailOptions,
): Promise<void> {
  const reservation = await prisma.reservation.findFirst({
    where: { order_number: orderNumber, is_deleted: false },
    select: {
      id: true,
      order_number: true,
      email_sent: true,
      email_resend_reason: true,
      created_at: true,
      sub_total: true,
      tax_amount: true,
      grand_total: true,
      customer: { select: { email: true } },
      email: true,
      gift_card_amount: true,
      gift_card_applied: true,
      reservation_items: {
        select: { product_type: true },
      },
    },
  });

  if (!reservation) return;
  if (reservation.email_sent && !options?.forceResend) return;

  const bookingRef = String(reservation.order_number);
  const toEmail =
    options?.toEmail?.trim() ||
    reservation.customer?.email ||
    reservation.email ||
    '';
  if (!toEmail) return;

  let emailSubject = 'Booking Confirmed';

  if (reservation.email_resend_reason) {
    switch (reservation.email_resend_reason) {
      case email_resend_reason.SEAT_SWAP:
        emailSubject = 'Booking Updated (Seat Swapped)';
        break;

      case email_resend_reason.PARTIAL_CANCELLATION:
        emailSubject = 'Booking Updated (Partial Cancellation)';
        break;

      case email_resend_reason.ADDON_ADDED:
        emailSubject = 'Booking Updated (Addon Purchased)';
        break;

      case email_resend_reason.ADDON_REMOVED:
        emailSubject = 'Booking Updated (Addon Removed)';
        break;

      case email_resend_reason.SEAT_UPGRADE:
        emailSubject = 'Booking Updated (Seat Upgraded)';
        break;

      case email_resend_reason.EVENT_UPDATE:
        emailSubject = 'Booking Updated (Event Updated)';
        break;

      case email_resend_reason.DET_COMPLETED:
        emailSubject = 'Booking Completed (DET Synced)';
        break;

      case email_resend_reason.SCHEDULE_SWAP:
        emailSubject = 'Booking Updated (Schedule Changed)';
        break;
    }
  }

  // Attachments (ticket PDFs, receipt PDFs)
  const bookingRecordsWithPdfUrls = await prisma.booking_record.findMany({
    where: {
      reservation_id: reservation.id,
      is_deleted: false,
      booking_status: reservation_status.CONVERTED,
    },
    select: {
      ticket_pdf_url: true,
      receipt_pdf_url: true,
      addon_pdf_url: true,
    },
  });

  const ticketUrls = bookingRecordsWithPdfUrls
    .map((record) => record.ticket_pdf_url)
    .filter((url): url is string => Boolean(url && url.trim()));

  const receiptUrl =
    bookingRecordsWithPdfUrls.find((record) => record.receipt_pdf_url?.trim())
      ?.receipt_pdf_url ?? null;

  const addonUrl =
    bookingRecordsWithPdfUrls.find((record) => record.addon_pdf_url?.trim())
      ?.addon_pdf_url ?? null;

  const pdfUrls = [
    ...ticketUrls,
    ...(receiptUrl ? [receiptUrl] : []),
    ...(addonUrl ? [addonUrl] : []),
  ];

  const uniquePdfUrls = [...new Set(pdfUrls)];

  const baseUrl = `${process.env['BUCKET_HOST']}`.replace(/\/$/, '');
  const bucket = `${process.env['BUCKET_NAME']}`.replace(/^\/|\/$/g, '');

  const attachments = uniquePdfUrls.map((url, index) => {
    const finalUrl =
      url.startsWith('http') ? url : `${baseUrl}/${bucket}/${url}`;

    const clean = finalUrl.split('?')[0] ?? '';
    const name =
      clean.substring(clean.lastIndexOf('/') + 1) ||
      `attachment-${index + 1}.pdf`;

    return {
      filename: name,
      path: finalUrl,
      contentType: 'application/pdf',
    };
  });

  // ── Product types ─────────────────────────────────────────────────────────
  const productTypes = reservation.reservation_items.map((i) =>
    normalizeProductType(i.product_type),
  );
  const uniqueProductTypes = [...new Set(productTypes)];

  // ── Loop — send one email per product type ────────────────────────────────
  for (const type of uniqueProductTypes) {
    let html = '';
    let subject = '';

    // ── EVENT ───────────────────────────────────────────────────────────────
    if (type === 'EVENT') {
      const records = await prisma.booking_record.findMany({
        where: {
          order_number: orderNumber,
          product_type: product_type.EVENT,
          booking_status: reservation_status.CONVERTED,
          is_deleted: false,
          is_active: true,
        },
        orderBy: { id: 'asc' },
        select: {
          order_number: true,
          customer_name: true,
          customer_email: true,
          currency_code: true,
          schedule_date: true,
          schedule_start: true,
          product_name: true,
          product_type: true,
          event_organiser_name: true,
          offer_applied: true,
          offer_discount_amount: true,
          zone_name: true,
          gate_name: true,
          screen_name: true,
          event_thumbnail_url: true,
          total_price: true,
          quantity: true,
          unit_price: true,
          sub_total: true,
          tax_amount: true,
          ticket_class_name: true,
          seat_name: true,
          seat_number: true,
          tax_type_names: true,
          tax_natures: true,
          tax_values: true,
          tax_amounts: true,
          is_addon_purchased: true,
          reservation_item_id: true,
          payment_date: true,
          det_status: true,
        },
      });

      if (records.length === 0) continue;

      // After — destructure first
      const { products: eventProductInfo, groupedAddons: eventGroupedAddons } =
        await groupBookingEventProductInfo(
          records as unknown as EventBookingRecordEmailRow[],
        );
      const taxBreakdown = buildTaxBreakdown(
        records as unknown as EventBookingRecordEmailRow[],
      );

      const amount = Number(
        reservation.grand_total ??
          records.reduce((sum, row) => sum + Number(row.unit_price ?? 0), 0),
      );

      const customerName =
        String(records[0]?.customer_name ?? '').trim() || 'Customer';

      const currency =
        String(records[0]?.currency_code ?? '').trim() || '';

      const paymentDate: string = records[0]?.payment_date
        ? new Date(records[0].payment_date).toISOString().split('T')[0]!
        : '';

      html = await buildBookingConfirmedEmailHtml({
        customerName,
        bookingRef,
        amount,
        tax: Number(reservation.tax_amount ?? 0).toFixed(2),
        currency,
        paymentDate,
        productType: 'EVENT',
        eventProductInfo,
        groupedAddons: eventGroupedAddons,
        taxBreakdown,
        giftCardApplied: Boolean(reservation.gift_card_applied),
        giftCardAmount: Number(reservation.gift_card_amount ?? 0).toFixed(2),
        offerApplied: records.some((r) => r.offer_applied),
        offerDiscountAmount: records.reduce(
          (total, r) =>
            r.offer_applied ? total + Number(r.offer_discount_amount ?? 0) : total,
          0,
        ),
        detStatus: resolveDetStatusForEmail(records),
      });

      subject = `${emailSubject} - #${bookingRef}`;
    }

    // ── CASH_CARD ────────────────────────────────────────────────────────────
    if (type === 'CASH_CARD') {
      const ccTxRows = await prisma.cash_card_transaction.findMany({
        where: { reservation_id: reservation.id, is_deleted: false },
        select: {
          cash_card_id: true,
          transaction: {
            select: {
              grand_total: true,
              tax_amount: true,
              currency: { select: { code: true } },
              payment_date: true,
            },
          },
        },
      });

      const currency = String(ccTxRows[0]?.transaction?.currency?.code ?? '').trim();
      const paymentDate: string = ccTxRows[0]?.transaction?.payment_date
        ? new Date(ccTxRows[0].transaction.payment_date).toISOString().split('T')[0]!
        : '';

      const cardIds = [
        ...new Set(ccTxRows.map((r) => r.cash_card_id).filter(Boolean)),
      ];
      if (cardIds.length === 0) continue;

      const cards = await prisma.cash_card.findMany({
        where: { id: { in: cardIds }, is_deleted: false },
        select: {
          card_number: true,
          balance: true,
          pin_code: true,
          expires_at: true,
          holder_name: true,
        },
      });

      const cashCards: CashCardEmailInfo[] = cards.map((card) => ({
        cardNumber: card.card_number,
        balance: Number(card.balance ?? 0).toFixed(2),
        pin: card.pin_code,
        expiryDate: card.expires_at
          ? moment(card.expires_at).format('DD MMMM YYYY')
          : '-',
        name: card.holder_name || 'Customer',
      }));

      html = await buildBookingConfirmedEmailHtml({
        customerName: 'Customer',
        bookingRef,
        tax: '0',
        currency,
        paymentDate,
        productType: 'CASH_CARD',
        cashCards,
      });

      subject = `Gift Card Received - #${bookingRef}`;
    }

    // ── SINGLE ───────────────────────────────────────────────────────────────
    if (type === 'SINGLE') {
      const records = await prisma.booking_record.findMany({
        where: {
          order_number: orderNumber,
          product_type: product_type.SINGLE,
          booking_status: reservation_status.CONVERTED,
          is_deleted: false,
          is_active: true,
        },
        orderBy: { id: 'asc' },
        select: {
          order_number: true,
          product_id: true,
          product_name: true,
          product_type: true,
          schedule_date: true,
          schedule_start: true,
          quantity: true,
          unit_price: true,
          total_price: true,
          ticket_class_name: true,
          customer_name: true,
          customer_email: true,
          currency_code: true,
          offer_applied: true,
          offer_discount_amount: true,
          sub_total: true,
          tax_amount: true,
          tax_type_names: true,
          tax_natures: true,
          tax_values: true,
          tax_amounts: true,
          event_organiser_name: true,
          screen_name: true,
          event_thumbnail_url: true,
          is_addon_purchased: true,
          reservation_item_id: true,
          payment_date: true,
          det_status: true,
        },
      });

      if (!records || records.length === 0) continue;

      const { products: singleProductInfo, groupedAddons: singleGroupedAddons } =
        await groupBookingSingleProductInfo(
          records as unknown as SingleBookingRecordEmailRow[],
        );

      const amount = Number(
        reservation.grand_total ??
          records.reduce((sum, r) => sum + Number(r.total_price ?? 0), 0),
      );

      const taxBreakdown = buildTaxBreakdown(
        records as unknown as EventBookingRecordEmailRow[],
      );
      const totalTax = Number(reservation.tax_amount ?? 0);

      const customerName =
        String(records[0]?.customer_name ?? '').trim() || 'Customer';

      const currency = String(records[0]?.currency_code ?? '').trim() || '';

      const paymentDate: string = records[0]?.payment_date
        ? new Date(records[0].payment_date).toISOString().split('T')[0]!
        : '';

      html = await buildBookingConfirmedEmailHtml({
        customerName,
        bookingRef,
        amount,
        tax: totalTax.toFixed(2),
        currency,
        paymentDate,
        productType: 'SINGLE',
        singleProductInfo,
        groupedAddons: singleGroupedAddons,
        taxBreakdown,
        giftCardApplied: Boolean(reservation.gift_card_applied),
        giftCardAmount: Number(reservation.gift_card_amount ?? 0).toFixed(2),
        offerApplied: records.some((r) => r.offer_applied),
        offerDiscountAmount: records.reduce(
          (total, r) =>
            r.offer_applied ? total + Number(r.offer_discount_amount ?? 0) : total,
          0,
        ),
        detStatus: resolveDetStatusForEmail(records),
      });

      subject = `${emailSubject} - #${bookingRef}`;
    }

    // ── Send ─────────────────────────────────────────────────────────────────
    if (html) {
      await emailService.sendEmail({ to: toEmail, subject, html, attachments });
    }
  }

  // ── Mark email as sent ────────────────────────────────────────────────────
  await prisma.reservation.update({
    where: { order_number: orderNumber },
    data: { email_sent: true },
  });
}