import { prisma } from '@/config/prisma';
import { generateReceiptPDF } from '@/templates/receipt-pdf';
import { UploadService } from '@/modules/v1/pos/upload/upload.service';

type BookingRecordRow = {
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
};

const uploadService = new UploadService();

function buildReceiptLines(bookingRecords: BookingRecordRow[]): Array<{
	description: string;
	quantity: number;
	unitPrice: number;
	amount: number;
	vatAmount: number;
	lineTotal: number;
}> {
	const grouped = new Map<
		string,
		{ description: string; quantity: number; amount: number; vatAmount: number; lineTotal: number }
	>();

	for (const row of bookingRecords) {
		const productName = String(row.product_name ?? '').trim() || 'Item';
		const ticketClass = String(row.ticket_class_name ?? '').trim() || '-';
		const productType = String(row.product_type ?? '').trim() || 'Item';

		const key = `${productName}|${ticketClass}`;

		const existing = grouped.get(key) ?? {
			description: productType === 'CASH_CARD'
				? productName
				: `${productName} - ${ticketClass}`,
			quantity: 0,
			amount: 0,
			vatAmount: 0,
			lineTotal: 0,
		};

		existing.quantity += Number(row.quantity ?? 0);
		existing.amount += Number(row.sub_total ?? 0);
		existing.vatAmount += Number(row.tax_amount ?? 0);
		existing.lineTotal += Number(row.sub_total ?? 0) + Number(row.tax_amount ?? 0);

		grouped.set(key, existing);
	}

	return Array.from(grouped.values()).map((line) => ({
		description: line.description,
		quantity: line.quantity,
		unitPrice: line.quantity > 0 ? line.amount / line.quantity : 0,
		amount: line.amount,
		vatAmount: line.vatAmount,
		lineTotal: line.lineTotal,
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

export async function generateReceiptPdf(transactionId: number): Promise<string[]> {
	const transaction = await prisma.transaction_master.findFirst({
		where: { id: transactionId, is_deleted: false },
		select: {
			id: true,
			reservation: {
				select: {
					id: true,
					order_number: true,
					gift_card_applied: true,
					gift_card_amount: true,
				},
			},
			payment_date: true,
			sub_total: true,
			tax_amount: true,
			grand_total: true,
		},
	});

	if (!transaction?.reservation?.id) {
		return [];
	}

	const bookingRecords = await prisma.booking_record.findMany({
		where: {
			transaction_id: transactionId,
			is_deleted: false,
			is_active: true,
		},
		orderBy: { id: 'asc' },
		select: {
			id: true,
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
		},
	});

	if (bookingRecords.length === 0) {
		return [];
	}

	const bookingRef = String(transaction.reservation?.order_number).trim();
	const customerName = String(bookingRecords[0]?.customer_name ?? '').trim() || 'Customer';
	const currency = bookingRecords[0]?.currency_code ?? '-';
	const paymentDate = transaction.payment_date
		? new Date(transaction.payment_date).toISOString().split('T')[0] ?? ''
		: '';
	const offerApplied = bookingRecords.some(record => record.offer_applied);
	const offerDiscountAmount = bookingRecords.reduce((total, record) => {
		if (record.offer_applied) {
			return total + Number(record.offer_discount_amount ?? 0);
		}
		return total;
	}, 0);

	const receiptLines = buildReceiptLines(bookingRecords as unknown as BookingRecordRow[]);
	const taxBreakdown = buildTaxBreakdown(bookingRecords as unknown as BookingRecordRow[]);

	const receiptPdfBuffer = await generateReceiptPDF({
		invoiceNumber: `TX-${transaction.id}`,
		invoiceDate: paymentDate,
		customerName,
		customerAccountNumber: '-',
		quotationNumber: '-',
		customerPoNumber: '-',
		currency,
		lines: receiptLines,
		subtotal: Number(transaction.sub_total ?? 0),
		vatTotal: Number(transaction.tax_amount ?? 0),
		grandTotal: Number(Number(transaction.sub_total ?? 0) + Number(transaction.tax_amount ?? 0)),
		giftCardApplied: Boolean(transaction.reservation?.gift_card_applied),
		giftCardAmount: Number(transaction.reservation?.gift_card_amount ?? 0),
		offerApplied,
		offerDiscountAmount,
		paymentReceived: Number(transaction.grand_total ?? 0),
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

	return [uploadedReceipt.path];
}
