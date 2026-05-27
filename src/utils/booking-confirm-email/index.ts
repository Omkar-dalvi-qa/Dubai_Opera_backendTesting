import { prisma } from '@/config/prisma';
import { emailService } from '@/utils/email.service';
import ejs from 'ejs';
import moment from 'moment';
import { readFile } from 'fs/promises';
import path from 'path';
import {
  GroupedEventProductInfo,
  GroupedSingleProductInfo,
  CashCardEmailInfo,
  Addon,
} from './types';
import { emailAssets, generateQrCodeUrl } from './assests';
import {
  normalizeProductType,
  resolveBookedEmailTemplateFile,
  groupBookingEventProductInfo,
  groupBookingSingleProductInfo,
  buildTaxBreakdown,
} from './utils';

async function buildBookingConfirmedEmailHtml(args: {
  customerName: string;
  bookingRef: string;
  amount?: number;
  tax?: string;
  currency: string;
  paymentDate: string;
  productType: string;
  eventProductInfo?: GroupedEventProductInfo[];
  singleProductInfo?: GroupedSingleProductInfo[];
  taxBreakdown?: Array<{
    name: string;
    nature: string;
    value: string;
    amount: string;
  }>;
  cashCards?: CashCardEmailInfo[];
  giftCardApplied?: boolean;
  giftCardAmount?: string;
  offerApplied?: boolean;
  offerDiscountAmount?: number;
  addonsPurchased?: boolean;
  addons?: Addon[];
}): Promise<string> {
  const templateFileName = resolveBookedEmailTemplateFile(args.productType);
  let templatePath: string | null = null;

  if (templateFileName) {
    templatePath = path.join(process.cwd(), 'src', 'templates', templateFileName);
  }

  let templateData: Record<string, unknown> = {};

  if (args.productType === 'CASH_CARD' && args.cashCards?.length) {
    templateData = {
      name: args.cashCards[0]?.name || args.customerName,
      cards: args.cashCards,
      currency: args.currency,
      bookingRef: args.bookingRef,
    };
  } else if (args.productType === 'EVENT') {
    let ticketQrUrl = '';
	let tncQrUrl = '';
    if (args.bookingRef) {
      try {
        ticketQrUrl = await generateQrCodeUrl(args.bookingRef);
        tncQrUrl = await generateQrCodeUrl('https://uat-operawebsite.enpointe.io/en/terms-of-service');
      } catch (error) {
        console.error('QR generation failed:', error);
      }
    }

    const eventProductInfo = (args.eventProductInfo || []).map((item) => ({
      ...item,
      ticket_qr_url: ticketQrUrl,
      tnc_qr_url: tncQrUrl,
    }));

    templateData = {
      customerName: args.customerName,
      bookingRef: args.bookingRef,
      amount: args.amount,
      currency: args.currency,
      paymentDate: args.paymentDate,
      eventProductInfo,
      assets: emailAssets,
      addons: args.addons ?? [],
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
      taxBreakdown: args.taxBreakdown || [],
      giftCardApplied: args.giftCardApplied,
      giftCardAmount: args.giftCardAmount,
      offerApplied: args.offerApplied,
      offerDiscountAmount: args.offerDiscountAmount,
      addons: args.addons ?? [],
    };
  }

  if (Object.keys(templateData).length === 0) {
    templateData = {
      customerName: args.customerName,
      bookingRef: args.bookingRef,
      amount: args.amount,
      tax: args.tax,
      currency: args.currency,
      paymentDate: args.paymentDate,
      taxBreakdown: args.taxBreakdown || [],
      addons: args.addons ?? [],
    };
  }

  try {
    if (templatePath) {
      const template = await readFile(templatePath, 'utf8');
      if (template.trim()) {
        return ejs.render(template, templateData, { filename: templatePath });
      }
    }
  } catch (err) {
    console.error('EJS render error:', err);
  }

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Booking Confirmed</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 640px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #f7f7f7; border-radius: 8px; padding: 24px;">
          <h2 style="margin: 0 0 12px;">Booking Confirmed</h2>
          <p style="margin: 0 0 16px;">Hi ${args.customerName || 'Customer'},</p>
          <p style="margin: 0 0 10px;">Your booking has been confirmed successfully.</p>
          <p style="margin: 0 0 6px;"><strong>Booking Ref:</strong> ${args.bookingRef}</p>
          <p style="margin: 0 0 6px;"><strong>Amount Paid:</strong> ${args.currency} ${args.amount ?? ''}</p>
          <p style="margin: 0 0 16px;"><strong>Payment Date:</strong> ${args.paymentDate}</p>
        </div>
      </body>
    </html>
  `;
}

export async function sendBookingConfirmedEmail(transactionId: number): Promise<void> {
  const transaction = await prisma.transaction_master.findFirst({
    where: { id: transactionId, is_deleted: false },
    select: {
      id: true,
      email_sent: true,
      created_at: true,
      sub_total: true,
      tax_amount: true,
      grand_total: true,
      customer: { select: { email: true } },
      currency: { select: { code: true } },
      reservation: {
        select: {
          id: true,
          order_number: true,
          email: true,
          gift_card_amount: true,
          gift_card_applied: true,
          reservation_items: {
            select: { product_type: true },
          },
        },
      },
    },
  });

  const reservation = transaction?.reservation;
  if (!transaction || transaction.email_sent || !reservation) return;

  const bookingRef = String(reservation.order_number ?? '').trim();
  const toEmail = transaction.customer?.email || reservation.email || '';

  if (!toEmail) return;

  const currency = transaction.currency?.code || '';
  const paymentDate = transaction.created_at
    ? new Date(transaction.created_at).toISOString().split('T')[0] || ''
    : '';

  const allBookingRecords = await prisma.booking_record.findMany({
    where: {
      transaction_id: transactionId,
      is_deleted: false,
      is_active: true,
    },
    orderBy: {
      id: 'asc',
    },
    select: {
      id: true,
      product_id: true,
      product_name: true,
      product_type: true,
      reservation_id: true,
      reservation_item_id: true,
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
      offer_applied: true,
      offer_discount_amount: true,
      tax_amount: true,
      tax_type_names: true,
      tax_natures: true,
      tax_values: true,
      tax_amounts: true,
      unit_price: true,
      ticket_pdf_url: true,
      receipt_pdf_url: true,
	  is_addon_purchased: true,
    },
  });

  if (!allBookingRecords.length) return;
  const addonPurchased = allBookingRecords.some(r => r.is_addon_purchased);
  let addons: Addon[] = [];
  if (addonPurchased) {
	const orderNumber = String(reservation.order_number ?? '').trim();
	const foundAddons = await prisma.reservation_item_addons.findMany({
		where: {
			reservation_item_id: { in: allBookingRecords.map(r => r.reservation_item_id) },
		},
		select: {
			id: true,
			reservation_item_id: true,
      unit_price: true,
			addon: {
				select: {
					id: true,
					name: true,
					addon_type: true,
					price: true,
				},
			},
			total_price: true,
			quantity: true,
		},
	});
	const groupedAddonsMap = new Map();

	for (const addonItem of foundAddons) {
		const addonId = addonItem.addon.id;

		const existing = groupedAddonsMap.get(addonId);

		if (existing) {
			existing.quantity =
				Number(existing.quantity || 0) +
				Number(addonItem.quantity || 0);

			existing.total_price =
				Number(existing.total_price || 0) +
				Number(addonItem.total_price || 0);
		} else {
			const qrUrl = generateQrCodeUrl
				? await generateQrCodeUrl(`${orderNumber}-${addonId}`)
				: undefined;

			const unitPrice = Number(addonItem.unit_price ?? addonItem.addon.price ?? 0);
			groupedAddonsMap.set(addonId, {
				id: String(addonId),
				addon_name: addonItem.addon.name,
				type: addonItem.addon.addon_type,
				quantity: addonItem.quantity,
				total_price: addonItem.total_price,
				price: unitPrice,
				qr_url: qrUrl,
			});
		}
	}

	addons = Array.from(groupedAddonsMap.values()).map(addon => ({
		...addon,
		price: Number(Number(addon.price).toFixed(2)),
		total_price: Number(Number(addon.total_price).toFixed(2)),
	}));
  }

  const baseUrl = `${process.env['BUCKET_HOST']}`.replace(/\/$/, '');
  const bucket = `${process.env['BUCKET_NAME']}`.replace(/^\/|\/$/g, '');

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
    let html = '';
    let subject = '';

    const pdfUrls = records.flatMap((record) => {
      const ticketUrls = Array.isArray(record.ticket_pdf_url)
        ? record.ticket_pdf_url
        : record.ticket_pdf_url
          ? [record.ticket_pdf_url]
          : [];
      const receiptUrls = Array.isArray(record.receipt_pdf_url)
        ? record.receipt_pdf_url
        : record.receipt_pdf_url
          ? [record.receipt_pdf_url]
          : [];

      return [...ticketUrls, ...receiptUrls];
    });

    const uniquePdfUrls = [...new Set(pdfUrls.filter(Boolean))];

    const productAttachments = uniquePdfUrls.map((url: string, index: number) => {
      const finalUrl =
        typeof url === 'string' && url.startsWith('http')
          ? url
          : `${baseUrl}/${bucket}/${url}`;

      const clean = finalUrl.split('?')[0] || '';
      const name =
        clean.substring(clean.lastIndexOf('/') + 1) || `attachment-${index + 1}.pdf`;

      return {
        filename: name,
        path: finalUrl,
        contentType: 'application/pdf',
      };
    });

    if (type === 'EVENT') {
      const eventProductInfo = await groupBookingEventProductInfo(records as any);
      const customerName = String(records[0]?.customer_name ?? '').trim() || 'Customer';

      html = await buildBookingConfirmedEmailHtml({
        customerName,
        bookingRef,
        currency,
        paymentDate,
        productType: 'EVENT',
        eventProductInfo,
		addons,
      });

      subject = `Booking Confirmed - ${bookingRef}`;
    }

    if (type === 'SINGLE') {
      const singleRecords = records as any[];
      const singleProductInfo = groupBookingSingleProductInfo(singleRecords);

      const amount = records.reduce((sum, r) => sum + Number(r.total_price ?? 0), 0);
      const taxBreakdown = buildTaxBreakdown(records as any);
      const totalTax = records.reduce((sum, r) => sum + Number(r.tax_amount ?? 0), 0);
      const customerName = String(records[0]?.customer_name ?? '').trim() || 'Customer';

      html = await buildBookingConfirmedEmailHtml({
        customerName,
        bookingRef,
        amount,
        tax: totalTax.toFixed(2),
        currency,
        paymentDate,
        productType: 'SINGLE',
        singleProductInfo,
        taxBreakdown,
        giftCardApplied: Boolean(reservation.gift_card_applied),
        giftCardAmount: Number(reservation.gift_card_amount ?? 0).toFixed(2),
        offerApplied: records.some((r) => r.offer_applied),
        offerDiscountAmount: records.reduce((total, r) => {
          if (r.offer_applied) {
            return total + Number(r.offer_discount_amount ?? 0);
          }
          return total;
        }, 0),
		addons,
      });

      subject = `Booking Confirmed - ${bookingRef}`;
    }

    if (type === 'CASH_CARD') {
      const ccTxRows = await prisma.cash_card_transaction.findMany({
        where: {
          transaction_id: transactionId,
          is_deleted: false,
        },
        select: {
          cash_card_id: true,
        },
      });

      const cardIds = [
        ...new Set(ccTxRows.map((r) => r.cash_card_id).filter(Boolean)),
      ];

      if (cardIds.length === 0) {
        continue;
      }

      const cards = await prisma.cash_card.findMany({
        where: {
          id: { in: cardIds as any[] },
          is_deleted: false,
        },
        select: {
          card_number: true,
          balance: true,
          pin_code: true,
          expires_at: true,
          holder_name: true,
        },
      });

      const cashCards = cards.map((card) => ({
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

      subject = `Gift Card Received - ${bookingRef}`;
    }

    if (html) {
      await emailService.sendEmail({
        to: toEmail,
        subject,
        html,
        attachments: productAttachments,
      });
    }
  }

  await prisma.transaction_master.update({
    where: { id: transactionId },
    data: { email_sent: true },
  });
}