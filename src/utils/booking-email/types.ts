export type EventBookingRecordEmailRow = {
	customer_name: string | null;
	order_number: string | null;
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
	is_addon_purchased?: boolean;
};

export type Addon ={
	id: string;
	name: string;
	type: string;
	price: number;
	total_price: number;
	quantity: number;
	qr_url?: string;
}

export type SingleBookingRecordEmailRow = {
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
	is_addon_purchased?: boolean;
};

export type GroupedEventProductInfo = {
	product_name: string;
	product_type: string;
	screen_name: string;
	event_thumbnail_url: string | null;
	product_class: string;
	event_start_time: string;
	doors_open_time: string;
	seat_label: string;
	total_price: number;
	gate_name: string;
	zone_name: string;
	ticket_qr_url?: string;
	tnc_qr_url?: string;
	addons?: Addon[];
};

export type GroupedSingleProductInfo = {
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
	addons?: Addon[];
};

export type CashCardEmailInfo = {
	cardNumber: string;
	balance: string;
	pin: string;
	expiryDate: string;
	name: string;
};