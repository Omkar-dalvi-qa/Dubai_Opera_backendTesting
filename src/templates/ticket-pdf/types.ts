export type AddonItem = {
    addon_id: number;
    addon_name: string;
    type: string;
    quantity: number;
    price: number;
};

export type TicketProductInfo = {
    product_name: string;
    product_class: string;
    event_start_time: string;
    seats: string[];
    gate_name: string | null;
    zone_name: string | null;
    zone_type: string | null;
    screen_name: string;
    total_price: number;
    event_organiser_name: string;
    ticket_count: number;
    event_thumbnail_url?: string | null;

    addons?: AddonItem[];
};

export type TicketPdfInput = {
    customerName: string;
    bookingRef: string;
    amount: string;
    currency: string;
    paymentDate: string;
    eventProductInfo: TicketProductInfo[];
    showTitle?: string;
    ticketSummary?: string;
};