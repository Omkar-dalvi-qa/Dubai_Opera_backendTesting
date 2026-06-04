import { 
    EventBookingRecordEmailRow, 
    GroupedEventProductInfo, 
    GroupedSingleProductInfo, 
    SingleBookingRecordEmailRow, 
} from './types';
import moment from 'moment';
import { safeBucketUrl } from './assests';

export const BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE: Record<string, string> = {
	EVENT: 'booked-email.event.ejs',
	CASH_CARD: 'booked-email.cashcard.ejs',
	SINGLE: 'booked-email.single.ejs',
};

export function normalizeProductType(value: string | null | undefined): string {
	return String(value ?? '')
		.trim()
		.toUpperCase();
}

export function resolveBookedEmailTemplateFile(productType: string): string | null {
	const templateFile = BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE[productType];
	if (templateFile) {
		return templateFile;
	}
	return null;
}

export async function groupBookingEventProductInfo(bookingRecords: EventBookingRecordEmailRow[]): Promise<GroupedEventProductInfo[]> {
    const ticketInfoList: GroupedEventProductInfo[] = [];

    for (const record of bookingRecords) {
        const productName = String(record.product_name ?? '').trim() || 'Product';
        const productClass = String(record.ticket_class_name ?? '').trim() || '-';
        const productType = normalizeProductType(record.product_type) || 'EVENT';
        const screenName = String(record.screen_name ?? '').trim() || '-';
        const eventThumbnailUrl = safeBucketUrl(String(record.event_thumbnail_url ?? '').trim()) || null;
        const eventStartValue = record.schedule_start ? new Date(record.schedule_start) : null;

        const eventStartTime =
            eventStartValue &&
            !Number.isNaN(eventStartValue.getTime())
                ? moment(eventStartValue).format(
                    'MMMM DD, h:mmA',
                )
                : '-';

        const doorOpenTime =
            eventStartValue &&
            !Number.isNaN(eventStartValue.getTime())
                ? moment(eventStartValue)
                    .subtract(30, 'minutes')
                    .format('h:mmA')
                : '-';

        const totalPrice = Number(record.total_price ?? 0);

        const gateName = String(record.gate_name ?? '').trim() || '-';
        const zoneName = String(record.zone_name ?? '').trim() || '-';
        const seatName = String(record.seat_name ?? '').trim();
        const seatNumber = String(record.seat_number ?? '').trim();
        const seatLabel = seatName && seatNumber
            ? `${seatName}:${seatNumber}`
            : (seatName || seatNumber || '-').trim();

        ticketInfoList.push({
            product_name: productName,
            product_type: productType,
            screen_name: screenName,
            event_thumbnail_url: eventThumbnailUrl,
            product_class: productClass,
            event_start_time: eventStartTime,
            doors_open_time: doorOpenTime,
            seat_label: seatLabel,
            total_price: totalPrice,
            gate_name: gateName,
            zone_name: zoneName,
        });
    }

    return Array.from(ticketInfoList);
}

export async function groupBookingSingleProductInfo(bookingRecords: SingleBookingRecordEmailRow[]): Promise<GroupedSingleProductInfo[]> {
    const ticketInfoList: GroupedSingleProductInfo[] = [];

    for (const record of bookingRecords) {
        const productName = String(record.product_name ?? '').trim() || 'Product';
        const productClass = String(record.ticket_class_name ?? '').trim() || '-';
        const productType = normalizeProductType(record.product_type) || 'SINGLE';
        const screenName = String(record.screen_name ?? '').trim() || '-';
        const ticketCount = Number(record.quantity ?? 0);
        const eventStartValue = record.schedule_start ? new Date(record.schedule_start) : null;

        const eventStartTime =
            eventStartValue &&
            !Number.isNaN(eventStartValue.getTime())
                ? moment(eventStartValue).format(
                    'MMMM DD, h:mmA',
                )
                : '-';

        const doorOpenTime =
            eventStartValue &&
            !Number.isNaN(eventStartValue.getTime())
                ? moment(eventStartValue)
                    .subtract(30, 'minutes')
                    .format('h:mmA')
                : '-';

        const totalPrice = Number(record.total_price ?? 0);

        ticketInfoList.push({
            product_name: productName,
            product_type: productType,
            screen_name: screenName,
            event_thumbnail_url: null,
            product_class: productClass,
            event_start_time: eventStartTime,
            doors_open_time: doorOpenTime,
            ticket_count: ticketCount,
            total_price: totalPrice,
        });
    }

    return Array.from(ticketInfoList);
}

export function buildTaxBreakdown(bookingRecords: EventBookingRecordEmailRow[]): Array<{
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
