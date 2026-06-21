import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { generateAddonPDFOpera, generateTicketPDFOpera } from '@/templates/ticket-pdf';
import { UploadService } from '@/modules/v1/pos/upload/upload.service';
import moment from 'moment';
import { PDFDocument } from 'pdf-lib';
import { reservation_status, payment_status } from '@prisma/client';
type BookingRecordRow = {
	id: number;
	internal_barcode: string | null;
	det_barcode: string | null;
	det_section_code: string | null;
	det_section: string | null;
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
	is_addon_purchased: boolean;
	reservation_item_id: number;
};

type GroupedProductInfo = {
	booking_row_id: number;
	ticket_qr_ref: string | null;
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
	gate_name: string | null;
	zone_name: string | null;
	zone_type: string | null;
};

type Addon = {
	id: number;
	addon_barcode: string | null;
	name: string;
	addon_type: string;
	price: number;
	total_price: number;
	quantity: number;
};

const uploadService = new UploadService();
const PRODUCT_TYPES_WITHOUT_TICKET_PDF = new Set<string>(['CASH_CARD']);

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

function resolveTicketBookingRef(record: {
	det_barcode: string | null;
	internal_barcode: string | null;
}): string | null {
	const detBarcode = String(record.det_barcode ?? '').trim();
	if (detBarcode) {
		return detBarcode;
	}

	const internalBarcode = String(record.internal_barcode ?? '').trim();
	return internalBarcode || null;
}

const ADDON_TYPE_LABEL_MAP: Record<string, string> = {
	FNB: 'F&B',
	MERCHANDISE: 'Merchandise',
	NO_CATEGORY: 'No Category',
};

async function fetchReservationAddons(reservationItemIds: number[]): Promise<Addon[]> {
	if (reservationItemIds.length === 0) {
		return [];
	}

	const foundAddons = await prisma.reservation_item_addons.findMany({
		where: {
			reservation_item_id: { in: reservationItemIds },
			is_deleted: false,
			is_active: true,
			payment_status: payment_status.PAID,
		},
		select: {
			id: true,
			addon_barcode: true,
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
		orderBy: { id: 'asc' },
	});

	return foundAddons.map(row => ({
		id: row.addon.id,
		addon_barcode: row.addon_barcode,
		name: row.addon.name,
		addon_type: ADDON_TYPE_LABEL_MAP[row.addon.addon_type] ?? row.addon.addon_type,
		price: Number(row.unit_price ?? 0),
		total_price: Number(row.total_price?.toFixed(2)),
		quantity: Number(row.quantity),
	}));
}

async function buildSeatTicketsFromRecord(record: BookingRecordRow): Promise<GroupedProductInfo[]> {
	const bookingRowId = record.id;
	const productName = String(record.product_name ?? '').trim() || 'Product';
	const productClass = `${String(record.ticket_class_name ?? '').trim()} ${String(record.det_section ?? '').trim()}`;
	const productType = normalizeProductType(record.product_type) || 'EVENT';
	const eventOrganiserName = formatOrganiserNames(record.event_organiser_name);
	const screenName = String(record.screen_name ?? '').trim() || '-';
	const eventThumbnailUrl = String(record.event_thumbnail_url ?? '').trim() || null;
	const eventStartValue = record.schedule_start ? new Date(record.schedule_start) : null;

	const eventStartTime =
		eventStartValue && !Number.isNaN(eventStartValue.getTime())
			? moment(eventStartValue).format('ddd, DD MMM, YYYY hh:mm A')
			: '-';

	const totalPrice = Number(record.total_price ?? 0);
	const quantity = Math.max(1, Number(record.quantity ?? 0) || 1);
	const unitPrice = quantity > 0 ? totalPrice / quantity : totalPrice;

	const gateName = record.gate_name ? String(record.gate_name ?? '').trim() : null;
	const zoneName = record.zone_name ? String(record.zone_name ?? '').trim() || null : null;
	const seatName = String(record.seat_name ?? '').trim();
	const seatNumber = String(record.seat_number ?? '').trim();
	const seatLabel = seatName && seatNumber ? `${seatName}:${seatNumber}` : (seatName || seatNumber || '').trim();
	const zone_type = record.zone_type ? String(record.zone_type ?? '').trim() : null;

	const baseTicket: Omit<GroupedProductInfo, 'seats' | 'ticket_count' | 'total_price'> = {
		booking_row_id: bookingRowId,
		ticket_qr_ref: resolveTicketBookingRef(record),
		product_name: productName,
		product_type: productType,
		event_organiser_name: eventOrganiserName,
		screen_name: screenName,
		event_thumbnail_url: eventThumbnailUrl,
		product_class: productClass,
		event_start_time: eventStartTime,
		gate_name: gateName,
		zone_name: zoneName,
		zone_type: zone_type,
	};

	if (seatLabel) {
		return [
			{
				...baseTicket,
				seats: [seatLabel],
				ticket_count: 1,
				total_price: unitPrice,
			},
		];
	}

	return Array.from({ length: quantity }, () => ({
		...baseTicket,
		seats: [],
		ticket_count: quantity,
		total_price: unitPrice,
	}));
}

export async function mergePdfBuffers(
  pdfBuffers: Buffer[],
): Promise<Buffer> {
  const mergedPdf = await PDFDocument.create();

  for (const buffer of pdfBuffers) {
    const pdf = await PDFDocument.load(buffer);

    const pages = await mergedPdf.copyPages(
      pdf,
      pdf.getPageIndices(),
    );

    pages.forEach((page) => mergedPdf.addPage(page));
  }

  const mergedBytes = await mergedPdf.save();

  return Buffer.from(mergedBytes);
}

export async function generateTicketPdf(orderNumber: string): Promise<{
  ticketUrls: string[];
  mergedPdfUrl: string | null;
  addonPdfUrl: string | null;
}> {
	let reservationId: string | undefined;

	try {
	const reservation = await prisma.reservation.findFirst({
		where: { order_number: orderNumber, is_deleted: false },
		select: {
			id: true,
			order_number: true,
			reservation_items: {
				select: {
					product_type: true,
				},
			},
			created_at: true,
			grand_total: true,
		},
	});

	if (!reservation) {
		logger.warn({ orderNumber }, 'Ticket PDF skipped: reservation not found');
		return { ticketUrls: [], mergedPdfUrl: null, addonPdfUrl: null };
	}

	reservationId = reservation.id;

	const productTypes = reservation?.reservation_items?.map(
		item => item.product_type
	) || [];

	const uniqueProductTypes = [
		...new Set(productTypes)
	];

	const bookingRef = String(reservation.order_number).trim();
	const uploadedUrls: string[] = [];
	const generatedTicketBuffers: Buffer[] = [];

	for (const type of uniqueProductTypes) {
		const normalizedType = normalizeProductType(type);
		if (PRODUCT_TYPES_WITHOUT_TICKET_PDF.has(normalizedType)) {
			continue;
		}
		if (normalizedType === 'EVENT' || normalizedType === 'SINGLE') {
			const bookingRecords = await prisma.booking_record.findMany({
				where: {
					reservation_id: reservationId,
					product_type: normalizedType,
					is_deleted: false,
					is_active: true,
					booking_status: reservation_status.CONVERTED,
					OR: [
						{ det_status: 'NON_DET' },
						{ det_status: 'DET_COMPLETED' },
					],
				},
				orderBy: { id: 'asc' },
				select: {
					id: true,
					order_number: true,
					internal_barcode: true,
					det_barcode: true,
					det_section_code: true,
					det_section: true,
					det_status: true,
					reservation_item_id: true,
					is_addon_purchased: true,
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
					payment_date: true,
				},
			});

			if (bookingRecords.length === 0) {
				continue;
			}

			const customerName = String(bookingRecords[0]?.customer_name ?? '').trim() || 'Customer';
			const amount = Number(reservation.grand_total ?? 0).toFixed(2);
			const currency = bookingRecords[0]?.currency_code;
			const paymentDate = bookingRecords[0]?.payment_date
				? new Date(bookingRecords[0]?.payment_date).toISOString().split('T')[0] ?? ''
				: '';

			const seatTicketsNested = await Promise.all(
				(bookingRecords as unknown as BookingRecordRow[]).map(record =>
					buildSeatTicketsFromRecord(record),
				),
			);
			const seatTickets = seatTicketsNested.flat();

			let index = 0;
			for (const ticket of seatTickets) {
				index++;
				const ticketQrRef = String(ticket.ticket_qr_ref ?? bookingRef).trim();

				const ticketPdfBuffer = await generateTicketPDFOpera({
					customerName,
					bookingRef: orderNumber,
					ticketQrRef,
					amount,
					currency,
					paymentDate,
					eventProductInfo: [ticket],
				});

				generatedTicketBuffers.push(ticketPdfBuffer);

				const seatSuffix = ticket.seats[0]
					? `-${toFileSafeProductName(ticket.seats[0])}`
					: '';
				const filename = `ticket-${bookingRef}-${index}-${toFileSafeProductName(
					ticket.product_name,
				)}${seatSuffix}.pdf`;
				const uploaded = await uploadService.processUploadedFile({
					originalname: filename,
					mimetype: 'application/pdf',
					size: ticketPdfBuffer.length,
					buffer: ticketPdfBuffer,
				} as Express.Multer.File);

				await prisma.booking_record.update({
					where: { id: ticket.booking_row_id },
					data: { ticket_pdf_url: uploaded.path },
				});

				uploadedUrls.push(uploaded.path);
			}
				
		}
		
		continue;
	}

	let mergedPdfUrl: string | null = null;
	let addonPdfUrl: string | null = null;
	let addonPdfBuffer: Buffer | null = null;

	const addonBookingRecords = await prisma.booking_record.findMany({
			where: {
				reservation_id: reservationId,
				is_deleted: false,
				is_active: true,
				booking_status: reservation_status.CONVERTED,
				is_addon_purchased: true,
			},
			select: {
				id: true,
				reservation_item_id: true,
			currency_code: true,
		},
	});

	if (addonBookingRecords.length > 0) {
		const reservationItemIds = [
			...new Set(
				addonBookingRecords
					.map(record => Number(record.reservation_item_id))
					.filter(id => Number.isFinite(id)),
			),
		];

		const addons = await fetchReservationAddons(reservationItemIds);

		if (addons.length > 0) {
			const currency = addonBookingRecords[0]?.currency_code;
			addonPdfBuffer = await generateAddonPDFOpera({
				bookingRef: bookingRef,
				ticketQrRef: bookingRef,
				addons,
				currency,
			});

			const addonFilename = `addons-${bookingRef}.pdf`;
			const uploadedAddon = await uploadService.processUploadedFile({
				originalname: addonFilename,
				mimetype: 'application/pdf',
				size: addonPdfBuffer.length,
				buffer: addonPdfBuffer,
			} as Express.Multer.File);

			addonPdfUrl = uploadedAddon.path;

			await prisma.booking_record.updateMany({
				where: {
					reservation_id: reservationId,
					is_deleted: false,
					is_active: true,
					booking_status: reservation_status.CONVERTED,
				},
				data: {
					addon_pdf_url: uploadedAddon.path,
				},
			});
		}
	}

	const buffersToMerge = [
		...generatedTicketBuffers,
		...(addonPdfBuffer ? [addonPdfBuffer] : []),
	];

	if (buffersToMerge.length > 0) {
		const mergedPdfBuffer = await mergePdfBuffers(buffersToMerge);

		const mergedFilename = `tickets-${bookingRef}.pdf`;

		const mergedUploaded = await uploadService.processUploadedFile({
			originalname: mergedFilename,
			mimetype: 'application/pdf',
			size: mergedPdfBuffer.length,
			buffer: mergedPdfBuffer,
		} as Express.Multer.File);

		mergedPdfUrl = mergedUploaded.path;

		await prisma.reservation.update({
			where: {
				id: reservationId,
			},
			data: {
				ticket_pdf_url: mergedUploaded.path,
			},
		});
	}

	logger.info(
		{
			type: 'pdf_generated',
			module: 'cron',
			operation: 'generateTicketPdf',
			orderNumber,
			reservationId,
		},
		'PDF generated',
	);

	return { ticketUrls: uploadedUrls, mergedPdfUrl: mergedPdfUrl, addonPdfUrl };
	} catch (error) {
		logger.error(
			{
				type: 'pdf_generation_failed',
				module: 'cron',
				operation: 'generateTicketPdf',
				orderNumber,
				reservationId,
				err: error,
			},
			'PDF generation failed',
		);
		void capturePosthogException(error, {
			module: 'cron',
			source: 'generateTicketPdf',
			operation: 'generateTicketPdf',
			orderNumber,
			reservationId,
		});
		throw error;
	}
}
