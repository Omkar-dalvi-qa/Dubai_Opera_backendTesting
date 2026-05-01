import { prisma } from '@/config/prisma';
import { generateTicketPDFOpera } from '@/templates/ticket-pdf';
import { UploadService } from '@/modules/v1/pos/upload/upload.service';
import moment from 'moment';

type BookingRecordRow = {
	product_name: string;
	product_type: string | null;
	ticket_class_name: string | null;
	schedule_date: Date | null;
	schedule_start: Date | null;
	zone_type: string | null;
	zone_name: string | null;
	gate_name: string | null;
	screen_name: string | null;
	event_organiser_name: string[];
	event_thumbnail_url: string | null;
	seat_name: string | null;
	seat_number: string | null;
	quantity: number;
	total_price: unknown;
	currency_code: string | null;
	customer_name: string | null;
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
	zone_type: string;
};

const uploadService = new UploadService();
const PRODUCT_TYPES_WITHOUT_TICKET_PDF = new Set<string>(['CASH_CARD']);

function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

function normalizeProductType(value: string | null | undefined): string {
	return String(value ?? '').trim().toUpperCase();
}

function toFileSafeProductName(name: string): string {
	return (
		name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 50) || 'product'
	);
}

function formatOrganiserNames(value: string[] | string | null): string {
	if (!value) return '-';
	const arr = Array.isArray(value) ? value.filter(Boolean) : [value];
	if (arr.length === 0) return '-';
	if (arr.length === 1) return arr[0] ?? '-';
	if (arr.length === 2) return `${arr[0] ?? '-'} and ${arr[1] ?? '-'}`;
	const last = arr[arr.length - 1]!;
	return `${arr.slice(0, -1).join(', ')} and ${last}`;
}

function groupBookingProductInfo(bookingRecords: BookingRecordRow[]): GroupedProductInfo[] {
	const grouped = new Map<string, GroupedProductInfo>();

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
		const seatLabel = seatName && seatNumber ? `${seatName}:${seatNumber}` : (seatName || seatNumber || '-').trim();
		const zone_type = String(record.zone_type ?? '').trim();

		const groupKey = [productName, productClass, eventDate, eventStartTime, gateName, zoneName, zone_type].join('|');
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
			zone_type: zone_type,
		});
	}

	return Array.from(grouped.values());
}

export async function generateTicketPdf(transactionId: number): Promise<string[]> {
	const transaction = await prisma.transaction_master.findFirst({
		where: { id: transactionId, is_deleted: false },
		select: {
			id: true,
			reservation_id: true,
			reservation: {
				select: {
					reservation_items: {
						select: {
							product_type: true,
						}
					}
				}
			},
			created_at: true,
			grand_total: true,
		},
	});

	if (!transaction?.reservation_id) {
		return [];
	}

	const productTypes = transaction?.reservation?.reservation_items?.map(
		item => item.product_type
	) || [];

	const uniqueProductTypes = [
		...new Set(productTypes)
	];

	const uploadedUrls: string[] = [];

	for (const type of uniqueProductTypes) {
		const normalizedType = normalizeProductType(type);
		if (PRODUCT_TYPES_WITHOUT_TICKET_PDF.has(normalizedType)) {
			continue;
		}
		if (normalizedType === 'EVENT') {
				const bookingRecords = await prisma.booking_record.findMany({
					where: {
						transaction_id: transactionId,
						product_type: normalizedType,
						is_deleted: false,
						is_active: true,
					},
					orderBy: { id: 'asc' },
					select: {
						product_name: true,
						product_type: true,
						ticket_class_name: true,
						schedule_date: true,
						schedule_start: true,
						zone_name: true,
						zone_type: true,
						gate_name: true,
						screen_name: true,
						event_organiser_name: true,
						event_thumbnail_url: true,
						seat_name: true,
						seat_number: true,
						quantity: true,
						total_price: true,
						currency_code: true,
						customer_name: true,
					},
				});

				if (bookingRecords.length === 0) {
					continue;
				}

				const bookingRef = String(transaction.reservation_id ?? transaction.id);
				const customerName = String(bookingRecords[0]?.customer_name ?? '').trim() || 'Customer';
				const amount = Number(transaction.grand_total ?? 0).toFixed(2);
				const currency = bookingRecords[0]?.currency_code ?? '-';
				const paymentDate = transaction.created_at
					? new Date(transaction.created_at).toISOString().split('T')[0] ?? ''
					: '';

				const eventProductInfo = groupBookingProductInfo(bookingRecords as unknown as BookingRecordRow[]);
				const productBuckets = new Map<string, GroupedProductInfo[]>();
				for (const product of eventProductInfo) {
					const bucket = productBuckets.get(product.product_name) ?? [];
					bucket.push(product);
					productBuckets.set(product.product_name, bucket);
				}

				let index = 0;
				for (const [productName, productItems] of productBuckets.entries()) {
					index++;
					const paginatedProductItems: GroupedProductInfo[] = [];

					for (const item of productItems) {
					if (item.seats.length <= 8) {
						// No pagination needed
						paginatedProductItems.push(item);
						continue;
					}

					// Split into chunks of 8 seats
					const seatChunks = chunkArray(item.seats, 8);

					for (const chunk of seatChunks) {
						const pricePerSeat = item.seats.length > 0 ? item.total_price / item.seats.length : 0;

						paginatedProductItems.push({
							...item,
							seats: chunk,
							ticket_count: chunk.length,
							total_price: pricePerSeat * chunk.length,
						});
					}
					}
					const ticketPdfBuffer = await generateTicketPDFOpera({
						customerName,
						bookingRef,
						amount,
						currency,
						paymentDate,
						eventProductInfo: paginatedProductItems,
					});

					const filename = `ticket-${bookingRef}-${index + 1}-${toFileSafeProductName(productName)}.pdf`;
					const uploaded = await uploadService.processUploadedFile({
						originalname: filename,
						mimetype: 'application/pdf',
						size: ticketPdfBuffer.length,
						buffer: ticketPdfBuffer,
					} as Express.Multer.File);

					uploadedUrls.push(uploaded.path);
				}

				
				continue;
			}
		}
	await (prisma as any).reservation.update({
		where: { id: transaction.reservation_id },
		data: { ticket_pdf_url: uploadedUrls },
	});
	return uploadedUrls;
}
