import { prisma } from '@/config/prisma';
import { emailService } from '@/utils/email.service';
import ejs from 'ejs';
import moment from 'moment';
import { readFile } from 'fs/promises';
import path from 'path';

type EventBookingRecordEmailRow = {
	customer_name: string | null;
	customer_email: string | null;
	currency_code: string | null;
	schedule_date: Date | null;
	schedule_start: Date | null;
	product_name: string;
	product_type: string | null;
	event_organiser_name: any[];
	screen_name: string | null;
	event_thumbnail_url: string | null;
	quantity: number;
	unit_price: unknown;
	sub_total: unknown;
	tax_amount: unknown;
	total_price: unknown;
	ticket_class_name: string | null;
	seat_name: string | null;
	seat_number: string | null;
	zone_name: string | null;
	gate_name: string | null;
	tax_type_names: string[];
	tax_natures: string[];
	tax_values: unknown[];
	tax_amounts: unknown[];
};

type SingleBookingRecordEmailRow = {
	customer_name: string | null;
	customer_email: string | null;
	currency_code: string | null;
	schedule_start: Date | null;
	product_name: string;
	product_type: string;
	ticket_type_name: string | null;
	ticket_class_name: string | null;
	quantity: number;
	unit_price: unknown;
	sub_total: unknown;
	tax_amount: unknown;
	total_price: unknown;
	tax_type_names: string[];
	tax_natures: string[];
	tax_values: unknown[];
	tax_amounts: unknown[];
	offer_applied?: boolean | null;
	offer_discount_amount?: unknown;
};

type GroupedEventProductInfo = {
	product_name: string;
	product_type: string;
	event_organiser_name: string;
	screen_name: string;
	event_thumbnail_url: string | null;
	ticket_count: number;
	product_class: string;
	event_start_time: string;
	seats: string[];
	total_price: number;
	gate_name: string;
	zone_name: string;
};

type GroupedSingleProductInfo = {
	product_name: string;
	product_type: string;
	event_start_time: string;
	items: Array<{
		ticket_class: string;
		ticket_type: string | null;
		ticket_count: number;
		total_price: number;
	}>;
	total_price: number;
};

type CashCardEmailInfo = {
	cardNumber: string;
	balance: string;
	pin: string;
	expiryDate: string;
	name: string;
};

const BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE: Record<string, string> = {
	EVENT: 'booked-email.event.ejs',
	CASH_CARD: 'booked-email.cashcard.ejs',
	SINGLE: 'booked-email.single.ejs',
};

function normalizeProductType(value: string | null | undefined): string {
	return String(value ?? '')
		.trim()
		.toUpperCase();
}

function resolveBookedEmailTemplateFile(productType: string): string | null {
	const templateFile = BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE[productType];
	if (templateFile) {
		return templateFile;
	}
	return null;
}

function groupBookingEventProductInfo(bookingRecords: EventBookingRecordEmailRow[]): GroupedEventProductInfo[] {
	const grouped = new Map<string, GroupedEventProductInfo>();
	function formatOrganiserNames(value: string[] | string | null): string {
		if (!value) return '-';

		const arr = Array.isArray(value) ? value.filter(Boolean) : [value];

		if (arr.length === 0) return '-';
		if (arr.length === 1) return arr[0] ?? '-';
		if (arr.length === 2) return `${arr[0] ?? '-'} and ${arr[1] ?? '-'}`;

		const last = arr[arr.length - 1]!;
		return `${arr.slice(0, -1).join(', ')} and ${last}`;
	}

	for (const record of bookingRecords) {
		const productName = String(record.product_name ?? '').trim() || 'Product';
		const productClass = String(record.ticket_class_name ?? '').trim() || '-';
		const productType = normalizeProductType(record.product_type) || 'EVENT';
		const eventOrganiserName = formatOrganiserNames(record.event_organiser_name);
		const screenName = String(record.screen_name ?? '').trim() || '-';
		const eventThumbnailUrl = String(record.event_thumbnail_url ?? '').trim() || null;
		const eventDateValue = record.schedule_date ? new Date(record.schedule_date) : null;
		const eventStartValue = record.schedule_start ? new Date(record.schedule_start) : null;
		const eventDate =
			eventDateValue && !Number.isNaN(eventDateValue.getTime())
				? moment(eventDateValue).format('DD/MMMM/YYYY')
				: '-';
		const eventStartTime =
			eventStartValue && !Number.isNaN(eventStartValue.getTime())
				? moment(eventStartValue).format('ddd, DD MMM, YYYY hh:mm A')
				: '-';

		const totalPrice = Number(record.total_price ?? 0);
		const ticketCount = Math.max(1, Number(record.quantity ?? 0) || 1);

		const gateName = String(record.gate_name ?? '').trim() || '-';
		const zoneName = String(record.zone_name ?? '').trim() || '-';
		const seatName = String(record.seat_name ?? '').trim();
		const seatNumber = String(record.seat_number ?? '').trim();
		const seatLabel = seatName && seatNumber
			? `${seatName}:${seatNumber}`
			: (seatName || seatNumber || '-').trim();

		const groupKey = [
			productName,
			productClass,
			eventDate,
			eventStartTime,
			gateName,
			zoneName,
			].join('|');
		const existing = grouped.get(groupKey);

		if (existing) {
			if (seatLabel) existing.seats.push(seatLabel);
			existing.total_price += totalPrice;
			existing.ticket_count += ticketCount;
			continue;
		}

		grouped.set(groupKey, {
			product_name: productName,
			product_type: productType,
			event_organiser_name: eventOrganiserName,
			screen_name: screenName,
			event_thumbnail_url: eventThumbnailUrl,
			ticket_count: ticketCount,
			product_class: productClass,
			event_start_time: eventStartTime,
			seats: seatLabel ? [seatLabel] : [],
			total_price: totalPrice,
			gate_name: gateName,
			zone_name: zoneName,
		});
	}

	return Array.from(grouped.values());
}

function groupBookingSingleProductInfo(bookingRecords: SingleBookingRecordEmailRow[]): GroupedSingleProductInfo[] {
	// First pass: group by product + schedule
	const productGrouped = new Map<string, {
		product_name: string;
		product_type: string;
		event_start_time: string;
		items: Map<string, { ticket_class: string; ticket_type: string | null; ticket_count: number; total_price: number }>;
	}>();

	for (const record of bookingRecords) {
		const productName = String(record.product_name ?? '').trim() || 'Product';
		const productType = normalizeProductType(record.product_type) || 'SINGLE';
		const ticketClass = String(record.ticket_class_name ?? '').trim() || '-';
		const ticketType = String(record.ticket_type_name ?? '').trim() || '-';

		const eventStartTime =
			!Number.isNaN(record.schedule_start?.getTime())
				? moment(record.schedule_start).format('ddd, DD MMM, YYYY hh:mm A')
				: '-';

		const totalPrice = Number(record.total_price ?? 0);
		const ticketCount = Math.max(1, Number(record.quantity ?? 0) || 1);

		// Group key: product + schedule
		const groupKey = [String(record.product_name ?? ''), eventStartTime].join('|');
		const lineItemKey = [ticketClass, ticketType].join('|');

		if (!productGrouped.has(groupKey)) {
			productGrouped.set(groupKey, {
				product_name: productName,
				product_type: productType,
				event_start_time: eventStartTime,
				items: new Map(),
			});
		}

		const group = productGrouped.get(groupKey)!;
		const existing = group.items.get(lineItemKey);

		if (existing) {
			existing.ticket_count += ticketCount;
			existing.total_price += totalPrice;
		} else {
			group.items.set(lineItemKey, {
				ticket_class: ticketClass,
				ticket_type: ticketType,
				ticket_count: ticketCount,
				total_price: totalPrice,
			});
		}
	}

	// Convert to final structure
	return Array.from(productGrouped.values()).map((group) => ({
		product_name: group.product_name,
		product_type: group.product_type,
		event_start_time: group.event_start_time,
		items: Array.from(group.items.values()),
		total_price: Array.from(group.items.values()).reduce((sum, item) => sum + item.total_price, 0),
	}));
}

function buildTaxBreakdown(bookingRecords: EventBookingRecordEmailRow[]): Array<{
	name: string;
	nature: string;
	value: string;
	amount: string;
}> {
	const taxMap = new Map<string, { nature: string; value: number; amount: number }>();

	for (const record of bookingRecords) {
		const typeNames = Array.isArray(record.tax_type_names) ? record.tax_type_names : [];
		const natures = Array.isArray(record.tax_natures) ? record.tax_natures : [];
		const values = Array.isArray(record.tax_values) ? record.tax_values : [];
		const amounts = Array.isArray(record.tax_amounts) ? record.tax_amounts : [];

		for (let i = 0; i < typeNames.length; i++) {
			const name = typeNames[i] ?? 'Tax';
			const nature = natures[i] ?? 'PERCENTAGE';
			const value = Number(values[i] ?? 0);
			const amount = Number(amounts[i] ?? 0);

			if (taxMap.has(name)) {
				const existing = taxMap.get(name)!;
				existing.amount += amount;
			} else {
				taxMap.set(name, { nature, value, amount });
			}
		}
	}

	return Array.from(taxMap.entries()).map(([name, { nature, value, amount }]) => ({
		name,
		nature,
		value: value.toFixed(2),
		amount: amount.toFixed(2),
	}));
}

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
	taxBreakdown?: Array<{ name: string; nature: string; value: string; amount: string }>;
	cashCards?: CashCardEmailInfo[];
	giftCardApplied?: boolean;
	giftCardAmount?: string;
	offerApplied?: boolean;
	offerDiscountAmount?: number;
}): Promise<string> {
	const templateFileName = resolveBookedEmailTemplateFile(args.productType);
	let templatePath = null;
	if (templateFileName) {
		templatePath = path.join(process.cwd(), 'src', 'templates', templateFileName);
	}

	// Build the EJS data object based on product type
	let templateData: Record<string, unknown> = {};

	if (args.productType === 'CASH_CARD' && args.cashCards && args.cashCards.length > 0) {
		// Cash-card template variables — pass the full array for multi-card support
		templateData = {
			name: args.cashCards[0]?.name || args.customerName,
			cards: args.cashCards,
			currency: args.currency,
			bookingRef: args.bookingRef,
		};
	} else if (args.productType === 'EVENT') {
		// Event template variables
		templateData = {
			customerName: args.customerName,
			bookingRef: args.bookingRef,
			amount: args.amount,
			tax: args.tax,
			currency: args.currency,
			paymentDate: args.paymentDate,
			taxBreakdown: args.taxBreakdown || [],
			showTitle: 'Booking Confirmed',
			showDateTime: args.paymentDate,
			ticketSummary: 'Tickets',
			seats: '-',
			eventProductInfo: args.eventProductInfo,
			giftCardApplied: args.giftCardApplied,
			giftCardAmount: args.giftCardAmount,
			offerApplied: args.offerApplied,
			offerDiscountAmount: args.offerDiscountAmount,
		};
	}

	if (args.productType === 'SINGLE') {
		// SINGLE product template variables — aggregated by product+schedule, no seats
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
			taxBreakdown: args.taxBreakdown || [],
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

  const bookingRef = String(transaction.id ?? reservation.id);

  const toEmail =
    transaction.customer?.email ||
    reservation.email ||
    '';

  if (!toEmail) return;

  const currency = transaction.currency?.code || '';
  const paymentDate: string = transaction.created_at
    ? new Date(transaction.created_at).toISOString().split('T')[0]!
    : '';

  // -------------------------------
  // Attachments (build once)
  // -------------------------------
  const reservationWithPdfUrls = await prisma.reservation.findFirst({
    where: { id: reservation.id, is_deleted: false },
    select: {
      ticket_pdf_url: true,
      receipt_pdf_url: true,
    },
  });

  const pdfUrls = [
    ...(Array.isArray(reservationWithPdfUrls?.ticket_pdf_url) ? reservationWithPdfUrls?.ticket_pdf_url : []),
    ...(Array.isArray(reservationWithPdfUrls?.receipt_pdf_url) ? reservationWithPdfUrls?.receipt_pdf_url : []),
  ];

  const baseUrl = `${process.env['BUCKET_HOST']}`.replace(/\/$/, '');
  const bucket = `${process.env['BUCKET_NAME']}`.replace(/^\/|\/$/g, '');

  const attachments = pdfUrls
    .filter(Boolean)
    .map((url: any, index: number) => {
      const finalUrl = typeof url === 'string' && url.startsWith('http')
        ? url
        : `${baseUrl}/${bucket}/${url}`;

      const clean = finalUrl.split('?')[0] || '';
      const name =
        clean.substring(clean.lastIndexOf('/') + 1) ||
        `attachment-${index + 1}.pdf`;

      return {
        filename: name,
        path: finalUrl,
        contentType: 'application/pdf',
      };
    });

  // -------------------------------
  // Product types
  // -------------------------------
  const productTypes = reservation.reservation_items.map((i) =>
    normalizeProductType(i.product_type),
  );

  const uniqueProductTypes = [...new Set(productTypes)];

  // -------------------------------
  // LOOP → SEND EMAIL PER TYPE
  // -------------------------------
  for (const type of uniqueProductTypes) {
    let html = '';
    let subject = '';

    // =====================
    // EVENT EMAIL
    // =====================
    if (type === 'EVENT') {
      const records = await prisma.booking_record.findMany({
        where: {
          transaction_id: transactionId,
          product_type: 'EVENT',
          is_deleted: false,
          is_active: true,
        },
        orderBy: { id: 'asc' },
        select: {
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
        },
      });

      if (records.length === 0) continue;

      const eventProductInfo = groupBookingEventProductInfo(records as any);
      const taxBreakdown = buildTaxBreakdown(records as any);
			// Prefer transaction-level grand total when available, otherwise fall back to per-row sums
			const amount = Number(transaction.grand_total ?? records.reduce((sum, row) => {
				return sum + Number(row.unit_price ?? 0);
			}, 0));

      const customerName =
        String(records[0]?.customer_name ?? '').trim() || 'Customer';

			html = await buildBookingConfirmedEmailHtml({
        customerName,
        bookingRef,
        amount,
				tax: (typeof transaction.tax_amount !== 'undefined' ? String(Number(transaction.tax_amount ?? 0).toFixed(2)) : '0'),
        currency,
        paymentDate,
        productType: 'EVENT',
        eventProductInfo,
        taxBreakdown,
        giftCardApplied: Boolean(reservation.gift_card_applied),
        giftCardAmount: Number(reservation.gift_card_amount ?? 0).toFixed(2),
		offerApplied: records.some(record => record.offer_applied),
		offerDiscountAmount: records.reduce((total, record) => {
			if (record.offer_applied) {
				return total + Number(record.offer_discount_amount ?? 0);
			}
			return total;
		}, 0),
      });

      subject = `Booking Confirmed - ${bookingRef}`;
    }

    // =====================
    // CASH CARD EMAIL
    // =====================
    if (type === 'CASH_CARD') {
      const ccTxRows = await prisma.cash_card_transaction.findMany({
        where: {
          transaction_id: transactionId,
          is_deleted: false,
        },
        select: { cash_card_id: true },
      });

      const cardIds = [...new Set(ccTxRows.map((r) => r.cash_card_id).filter(Boolean))];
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

	// =====================
	// SINGLE EMAIL
	// =====================
	if (type === 'SINGLE') {
		const records = await prisma.booking_record.findMany({
			where: {
				transaction_id: transactionId,
				product_type: 'SINGLE',
				is_deleted: false,
				is_active: true,
			},
			orderBy: { id: 'asc' },
			select: {
				product_id: true,
				product_name: true,
				product_type: true,
				schedule_start: true,
				quantity: true,
				unit_price: true,
				total_price: true,
				ticket_class_name: true,
				ticket_type_name: true,
				customer_name: true,
				offer_applied: true,
				offer_discount_amount: true,
				sub_total: true,
				tax_amount: true,
				tax_type_names: true,
				tax_natures: true,
				tax_values: true,
				tax_amounts: true,
			},
		});

		if (!records || records.length === 0) continue;

		const singleRecords = records as any[];
		const singleProductInfo = groupBookingSingleProductInfo(singleRecords);

    		// Prefer transaction totals for accurate amount/tax display (matches EVENT behaviour)
    		const amount = Number(transaction.grand_total ?? records.reduce((sum, r) => sum + Number(r.total_price ?? 0), 0));

    		// Build tax breakdown and total tax for SINGLE items (fall back to transaction tax if present)
    		const taxBreakdown = buildTaxBreakdown(records as any);
    		const totalTax = Number(typeof transaction.tax_amount !== 'undefined' ? Number(transaction.tax_amount ?? 0) : records.reduce((sum, r) => sum + Number(r.tax_amount ?? 0), 0));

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
				if (r.offer_applied) return total + Number(r.offer_discount_amount ?? 0);
				return total;
			}, 0),
		});

		subject = `Booking Confirmed - ${bookingRef}`;
	}


    // -------------------------------
    // SEND EMAIL PER TYPE
    // -------------------------------
    if (html) {
      await emailService.sendEmail({
        to: toEmail,
        subject,
        html,
        attachments,
      });
    }
  }

  // -------------------------------
  // Mark sent
  // -------------------------------
  await prisma.transaction_master.update({
    where: { id: transactionId },
    data: { email_sent: true },
  });
}
