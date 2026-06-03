export type EventBookingRecordEmailRow = {
	customer_name: string | null;
	order_number: string | null;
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
	unit_price: number;
	sub_total: number;
	tax_amount: number;
	total_price: number;
	ticket_class_name: string | null;
	seat_name: string | null;
	seat_number: string | null;
	zone_name: string | null;
	gate_name: string | null;
	tax_type_names: string[];
	tax_natures: string[];
	tax_values: number[];
	tax_amounts: number[];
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
	order_number: string | null;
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
	unit_price: number;
	sub_total: number;
	tax_amount: number;
	total_price: number;
	ticket_class_name: string | null;
	tax_type_names: string[];
	tax_natures: string[];
	tax_values: number[];
	tax_amounts: number[];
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
	screen_name: string;
	event_thumbnail_url: string | null;
	product_class: string;
	event_start_time: string;
	doors_open_time: string;
	total_price: number;
	ticket_count: number;
	ticket_qr_url?: string;
	tnc_qr_url?: string;
	addons?: Addon[];
};

export type CashCardEmailInfo = {
	cardNumber: string;
	balance: string;
	pin: string;
	expiryDate: string;
	name: string;
};