import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { generateReceiptPDF } from '@/templates/receipt-pdf';
import { UploadService } from '@/modules/v1/pos/upload/upload.service';
import { reservation_status, payment_status } from '@prisma/client';

type BookingRecordRow = {
	id: number;
	reservation_item_id: number;
	reservation_id: string;
	product_name: string;
	product_type: string;
	ticket_class_name: string;
	quantity: number;
	sub_total: unknown;
	tax_amount: unknown;
	total_price: unknown;
	tax_type_names: string[];
	tax_natures: string[];
	tax_values: unknown[];
	tax_amounts: unknown[];
	customer_name: string | null;
	currency_code: string | null;
	is_addon_purchased: boolean;
	is_tax_exclusive: boolean;
};

const uploadService = new UploadService();

async function buildReceiptLines(
  bookingRecords: BookingRecordRow[],
): Promise<
  Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
    vatAmount: number;
    lineTotal: number;
  }>
> {
  const grouped = new Map<
    string,
    {
      description: string;
      quantity: number;
      amount: number;
      vatAmount: number;
      lineTotal: number;
    }
  >();

  // ---------------------------------------------
  // Fetch all reservation item addons at once
  // ---------------------------------------------

  const reservationItemIds = bookingRecords
    .map(row => Number(row.reservation_item_id))
    .filter(id => Number.isFinite(id));

  const addons = await prisma.reservation_item_addons.findMany({
    where: {
      reservation_item_id: {
        in: reservationItemIds,
      },
      is_deleted: false,
      is_active: true,
      payment_status: payment_status.PAID,
    },
    include: {
      addon: true,
    },
  });

  const addonsByReservationItemId = new Map<number, typeof addons>();

  for (const addon of addons) {
    const key = addon.reservation_item_id;

    if (!addonsByReservationItemId.has(key)) {
      addonsByReservationItemId.set(key, []);
    }

    addonsByReservationItemId.get(key)!.push(addon);
  }

  // ---------------------------------------------
  // Process booking records
  // ---------------------------------------------

  for (const row of bookingRecords) {
    const productName = String(row.product_name ?? '').trim() || 'Item';

    const ticketClass = String(row.ticket_class_name ?? '').trim() || '-';
    const productType = String(row.product_type ?? '').trim() || 'Item';
    const key = `${productName}|${ticketClass}`;
    const existing = grouped.get(key) ?? {
      description:
        productType === 'CASH_CARD'
          ? productName
          : `${productName} - ${ticketClass}`,
      quantity: 0,
      amount: 0,
      vatAmount: 0,
      lineTotal: 0,
    };

    // ------------------------------------------------
    // Base product totals
    // ------------------------------------------------

	const subTotal = Number(row.sub_total ?? 0);
	const taxAmount = Number(row.tax_amount ?? 0);
	const isTaxInclusive = row.is_tax_exclusive === false;

    existing.quantity += Number(row.quantity ?? 0);
    existing.amount += Number(row.sub_total ?? 0);
    existing.vatAmount += Number(row.tax_amount ?? 0);
    existing.lineTotal += isTaxInclusive ? subTotal : subTotal + taxAmount;

    // ------------------------------------------------
    // Addons
    // ------------------------------------------------

    const reservationItemAddons =
      addonsByReservationItemId.get(
        Number(row.reservation_item_id),
      ) ?? [];

	for (const addonRow of reservationItemAddons) {
		const addonName =
			String(addonRow.addon?.name ?? '').trim() || 'Addon';

		const addonKey = `ADDON|${addonName}`;
		const addonExisting = grouped.get(addonKey) ?? {
			description: addonName,
			quantity: 0,
			amount: 0,
			vatAmount: 0,
			lineTotal: 0,
		};

		const addonQty = Number(addonRow.quantity ?? 0);
		const addonTotal = Number(addonRow.total_price ?? 0);

		// ---------------------------------------------
		// TAX INCLUSIVE extraction
		// ---------------------------------------------

		const itemSubTotal = Number(row.sub_total ?? 0);
		const itemTax = Number(row.tax_amount ?? 0);
		const inferredTaxPercent =
			itemSubTotal > 0
			? (itemTax / itemSubTotal) * 100
			: 0;
		let addonBaseAmount = addonTotal;
		let addonVatAmount = 0;

		if (inferredTaxPercent > 0) {
			addonBaseAmount = addonTotal;
			addonVatAmount = addonBaseAmount * (inferredTaxPercent / 100);
		}

		addonBaseAmount = Math.round(addonBaseAmount * 100) / 100;
		addonVatAmount = Math.round(addonVatAmount * 100) / 100;
		addonExisting.quantity += addonQty;
		addonExisting.amount += addonBaseAmount;
		addonExisting.vatAmount += addonVatAmount;
		addonExisting.lineTotal += addonTotal;
		grouped.set(addonKey, addonExisting);
	}
    grouped.set(key, existing);
  }

  // ---------------------------------------------
  // Final formatting
  // ---------------------------------------------

	return Array.from(grouped.entries())
		.sort(([aKey], [bKey]) => {
			const aIsAddon = aKey.startsWith('ADDON|');
			const bIsAddon = bKey.startsWith('ADDON|');

			// Normal products first
			if (aIsAddon !== bIsAddon) {
			return aIsAddon ? 1 : -1;
			}

			return 0;
		})
		.map(([, line]) => ({
			description: line.description,
			quantity: line.quantity,
			unitPrice: line.quantity > 0
				? Math.round((line.amount / line.quantity) * 100) / 100
				: 0,
			amount: Math.round(line.amount * 100) / 100,
			vatAmount: Math.round(line.vatAmount * 100) / 100,
			lineTotal: Math.round(line.lineTotal * 100) / 100,
	}));
}

function buildTaxBreakdown(bookingRecords: BookingRecordRow[]): Array<{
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

export async function generateReceiptPdf(orderNumber: string): Promise<string[]> {
	let reservationId: string | undefined;
	let transactionId: number | undefined;

	try {
	const reservation = await prisma.reservation.findFirst({
		where: { order_number: orderNumber, is_deleted: false },
		select: {
			id: true,
			order_number: true,
			gift_card_applied: true,
			gift_card_amount: true,
			sub_total: true,
			tax_amount: true,
			grand_total: true,
		},
	});

	if (!reservation) {
		return [];
	}

	reservationId = reservation.id;

	const bookingRecords = await prisma.booking_record.findMany({
		where: {
			reservation_id: reservationId,
			is_deleted: false,
			is_active: true,
			booking_status: reservation_status.CONVERTED,
		},
		orderBy: { id: 'asc' },
		select: {
			id: true,
			transaction_id: true,
			reservation_id: true,
			reservation_item_id: true,
			product_name: true,
			product_type: true,
			ticket_class_name: true,
			offer_applied: true,
			offer_discount_amount: true,
			quantity: true,
			sub_total: true,
			tax_amount: true,
			total_price: true,
			tax_type_names: true,
			tax_natures: true,
			tax_values: true,
			tax_amounts: true,
			customer_name: true,
			currency_code: true,
			is_addon_purchased: true,
			is_tax_exclusive: true,
			payment_date: true,
		},
	});

	if (bookingRecords.length === 0) {
		return [];
	}

	transactionId = bookingRecords[0]?.transaction_id ?? undefined;

	const bookingRef = String(reservation?.order_number).trim();
	const customerName = String(bookingRecords[0]?.customer_name ?? '').trim() || 'Customer';
	const currency = bookingRecords[0]?.currency_code ?? '-';
	const paymentDate = bookingRecords[0]?.payment_date
		? new Date(bookingRecords[0]?.payment_date).toISOString().split('T')[0] ?? ''
		: '';
	const offerApplied = bookingRecords.some(record => record.offer_applied);
	const offerDiscountAmount = bookingRecords.reduce((total, record) => {
		if (record.offer_applied) {
			return total + Number(record.offer_discount_amount ?? 0);
		}
		return total;
	}, 0);

	const receiptLines = await buildReceiptLines(bookingRecords as BookingRecordRow[]);
	const taxBreakdown = buildTaxBreakdown(bookingRecords as BookingRecordRow[]);

	const receiptPdfBuffer = await generateReceiptPDF({
		invoiceNumber: `${bookingRecords[0]?.transaction_id}`,
		invoiceDate: paymentDate,
		customerName,
		customerAccountNumber: '-',
		quotationNumber: '-',
		customerPoNumber: '-',
		currency,
		lines: receiptLines,
		subtotal: Number(reservation.sub_total ?? 0),
		vatTotal: Number(reservation.tax_amount ?? 0),
		grandTotal: Number(Number(reservation.sub_total ?? 0) + Number(reservation.tax_amount ?? 0)),
		giftCardApplied: Boolean(reservation?.gift_card_applied),
		giftCardAmount: Number(reservation?.gift_card_amount ?? 0),
		offerApplied,
		offerDiscountAmount,
		paymentReceived: Number(reservation.grand_total ?? 0),
		taxBreakdown,
	});

	const receiptFilename = `receipt-${bookingRef}.pdf`;
	const uploadedReceipt = await uploadService.processUploadedFile({
		originalname: receiptFilename,
		mimetype: 'application/pdf',
		size: receiptPdfBuffer.length,
		buffer: receiptPdfBuffer,
	} as Express.Multer.File);

	await prisma.booking_record.updateMany({
		where: { id: { in: bookingRecords.map(r => r.id) } },
		data: {
			receipt_pdf_url: uploadedReceipt.path,
		},
	});

	logger.info(
		{
			type: 'pdf_generated',
			module: 'cron',
			operation: 'generateReceiptPdf',
			orderNumber,
			reservationId,
			transactionId,
		},
		'PDF generated',
	);

	return [uploadedReceipt.path];
	} catch (error) {
		logger.error(
			{
				type: 'pdf_generation_failed',
				module: 'cron',
				operation: 'generateReceiptPdf',
				orderNumber,
				err: error,
			},
			'PDF generation failed',
		);
		void capturePosthogException(error, {
			module: 'cron',
			source: 'generateReceiptPdf',
			operation: 'generateReceiptPdf',
			orderNumber,
		});
		throw error;
	}
}
