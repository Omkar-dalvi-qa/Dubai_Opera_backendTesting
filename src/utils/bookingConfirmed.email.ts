import { prisma } from '@/config/prisma';
import { emailService } from '@/utils/email.service';
import ejs from 'ejs';
import moment from 'moment';
import { readFile } from 'fs/promises';
import path from 'path';

type BookingRecordEmailRow = {
	customer_name: string | null;
	customer_email: string | null;
	currency_code: string | null;
	schedule_date: Date | null;
	schedule_start: Date | null;
	product_name: string;
	product_type: string | null;
	event_organiser_name: string[];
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

type GroupedProductInfo = {
	product_name: string;
	product_type: string;
	event_organiser_name: string;
	screen_name: string;
	event_thumbnail_url: string | null;
	ticket_count: number;
	product_class: string;
	event_date: string;
	event_start_time: string;
	seats: string[];
	total_price: number;
	gate_name: string;
	zone_name: string;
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
};
const PRODUCT_TYPES_WITHOUT_TICKET_PDF = new Set<string>(['CASH_CARD']);

function normalizeProductType(value: string | null | undefined): string {
	return String(value ?? '')
		.trim()
		.toUpperCase();
}

function resolveBookedEmailTemplateFile(productTypes: string[]): string {
	const templateTypePreference = [
		...productTypes.filter((type) => !PRODUCT_TYPES_WITHOUT_TICKET_PDF.has(type)),
		...productTypes,
	];

	for (const type of templateTypePreference) {
		const templateFile = BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE[type];
		if (templateFile) {
			return templateFile;
		}
	}

	return BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE['EVENT']!;
}

function groupBookingProductInfo(bookingRecords: BookingRecordEmailRow[]): GroupedProductInfo[] {
	const grouped = new Map<string, GroupedProductInfo>();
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
				? moment(eventStartValue).format('hh:mm A')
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
			event_date: eventDate,
			event_start_time: eventStartTime,
			seats: seatLabel ? [seatLabel] : [],
			total_price: totalPrice,
			gate_name: gateName,
			zone_name: zoneName,
		});
	}

	return Array.from(grouped.values());
}

function buildTaxBreakdown(bookingRecords: BookingRecordEmailRow[]): Array<{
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
	amount: string;
	tax: string;
	currency: string;
	paymentDate: string;
	productInfo: GroupedProductInfo[];
	taxBreakdown?: Array<{ name: string; nature: string; value: string; amount: string }>;
	/** Populated only when the transaction is a CASH_CARD purchase (supports multiple cards). */
	cashCards?: CashCardEmailInfo[];
	/** Populated only when a gift card is applied to the transaction. */
	giftCardApplied?: boolean;
	giftCardAmount?: string;
}): Promise<string> {
	const productTypes = [...new Set(args.productInfo.map((p) => normalizeProductType(p.product_type)).filter(Boolean))];
	const primaryProductType = productTypes[0] ?? 'EVENT';
	const templateFileName = resolveBookedEmailTemplateFile(productTypes);
	const templatePath = path.join(process.cwd(), 'src', 'templates', templateFileName);

	// Build the EJS data object based on product type
	let templateData: Record<string, unknown>;

	if (primaryProductType === 'CASH_CARD' && args.cashCards && args.cashCards.length > 0) {
		// Cash-card template variables — pass the full array for multi-card support
		templateData = {
			name: args.cashCards[0]?.name || args.customerName,
			cards: args.cashCards,
			currency: args.currency,
			bookingRef: args.bookingRef,
			brandName: undefined,      // resolved inside the template via default
			bannerUrl: undefined,      // resolved inside the template via default
			supportEmail: undefined,   // resolved inside the template via default
			supportPhone: undefined,   // resolved inside the template via default
		};
	} else {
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
			productInfo: args.productInfo,
			giftCardApplied: args.giftCardApplied,
			giftCardAmount: args.giftCardAmount,
		};
	}

	try {
		const template = await readFile(templatePath, 'utf8');
		if (template.trim().length > 0) {
			return ejs.render(template, templateData, { filename: templatePath });
		}
	} catch {
		// Fallback below when template is missing/unreadable.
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
					<p style="margin: 0 0 6px;"><strong>Total Tax:</strong> ${args.currency} ${args.tax}</p>
					<p style="margin: 0 0 16px;"><strong>Payment Date:</strong> ${args.paymentDate}</p>
				</div>
			</body>
		</html>
	`;
}

export async function sendBookingConfirmedEmail(
	transactionId: number,
): Promise<void> {
	const transaction = await prisma.transaction_master.findFirst({
		where: { id: transactionId, is_deleted: false },
		include: {
			customer: { select: { email: true } },
			reservation: { select: { id: true, email: true, gift_card_amount: true, gift_card_applied: true } },
		},
	});

	const reservation = transaction?.reservation as { id: number; email: string | null; email_sent?: boolean } | null;

	if (!transaction || transaction.email_sent || !reservation) {
		return;
	}

	const bookingRecords = await prisma.booking_record.findMany({
		where: {
			transaction_id: transactionId,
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

	if (bookingRecords.length === 0) {
		return;
	}

	const toEmail =
		String(bookingRecords[0]?.customer_email ?? '').trim() ||
		String(transaction.customer?.email ?? '').trim() ||
		String(transaction.reservation?.email ?? '').trim();

	if (!toEmail) {
		return;
	}

	const productTypes = [
		...new Set(bookingRecords.map(r => normalizeProductType(r.product_type)))
	];

	const primaryProductType = productTypes[0] ?? 'EVENT';

	const bookingRef = String(transaction.reservation_id ?? transaction.id);
	const productInfo = groupBookingProductInfo(bookingRecords as BookingRecordEmailRow[]);
	const taxBreakdown = buildTaxBreakdown(bookingRecords as BookingRecordEmailRow[]);
	const customerName = String(bookingRecords[0]?.customer_name ?? '').trim() || 'Customer';
	const amount = Number(transaction.sub_total ?? 0).toFixed(2);
	const tax = Number(transaction.tax_amount ?? 0).toFixed(2);
	const currency = bookingRecords[0]?.currency_code ?? '-';
	const paymentDate = new Date(transaction.payment_date).toISOString().split('T')[0] ?? '';
	const giftCardApplied = Boolean(transaction.reservation?.gift_card_applied);
	const giftCardAmount = Number(transaction.reservation?.gift_card_amount ?? 0).toFixed(2);

	// ----------------------------------------------------------------
	// For CASH_CARD transactions: resolve ALL issued card details so the
	// cashcard email template can render multiple cards.
	// ----------------------------------------------------------------
	let cashCards: CashCardEmailInfo[] = [];
	if (primaryProductType === 'CASH_CARD') {
		const ccTxRows = await prisma.cash_card_transaction.findMany({
			where: {
				transaction_id: transactionId,
				is_deleted: false,
			},
			select: { cash_card_id: true },
			orderBy: { id: 'asc' },
		});

		const cardIds = [...new Set(ccTxRows.map((r) => r.cash_card_id).filter(Boolean))];

		if (cardIds.length > 0) {
			const cards = await prisma.cash_card.findMany({
				where: { id: { in: cardIds }, is_deleted: false },
				select: {
					id: true,
					card_number: true,
					balance: true,
					pin_code: true,
					expires_at: true,
					holder_name: true,
				},
				orderBy: { id: 'asc' },
			});

			cashCards = cards.map((card) => ({
				cardNumber: card.card_number,
				balance: Number(card.balance ?? 0).toFixed(2),
				pin: card.pin_code,
				expiryDate: card.expires_at
					? moment(card.expires_at).format('DD MMMM YYYY')
					: '-',
				name: String(card.holder_name ?? '').trim() || customerName,
			}));
		}
	}

	const html = await buildBookingConfirmedEmailHtml({
		customerName,
		bookingRef,
		amount,
		tax,
		currency,
		paymentDate,
		productInfo,
		taxBreakdown,
		cashCards,
		giftCardApplied,
		giftCardAmount,
	});

	const reservationWithPdfUrls = await (prisma as any).reservation.findFirst({
		where: { id: reservation.id, is_deleted: false },
		select: {
			ticket_pdf_url: true,
			receipt_pdf_url: true,
		},
	});

	const ticketPdfUrls: string[] = Array.isArray(reservationWithPdfUrls?.ticket_pdf_url)
		? reservationWithPdfUrls.ticket_pdf_url.filter((url: unknown): url is string => typeof url === 'string' && url.trim().length > 0)
		: [];

	const receiptPdfUrls: string[] = Array.isArray(reservationWithPdfUrls?.receipt_pdf_url)
		? reservationWithPdfUrls.receipt_pdf_url.filter((url: unknown): url is string => typeof url === 'string' && url.trim().length > 0)
		: [];

	const pdfUrls = [...ticketPdfUrls, ...receiptPdfUrls];
	const attachments = pdfUrls.map((url, index) => {
		const cleanUrl = String(url).split('?')[0] ?? '';
		const derivedName = cleanUrl.slice(cleanUrl.lastIndexOf('/') + 1) || `attachment-${index + 1}.pdf`;
		return {
			filename: derivedName,
			path: url,
			contentType: 'application/pdf',
		};
	});

	await emailService.sendEmail({
		to: toEmail,
		subject: `Booking Confirmed - ${bookingRef}`,
		html,
		attachments,
	});

	await prisma.transaction_master.update({
		where: { id: transactionId },
		data: {
			email_sent: true,
		},
	});
}
