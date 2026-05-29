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

export function groupBookingSingleProductInfo(bookingRecords: SingleBookingRecordEmailRow[]): GroupedSingleProductInfo[] {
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
