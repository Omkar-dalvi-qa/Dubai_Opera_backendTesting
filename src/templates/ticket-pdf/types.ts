export type AddonItem = {
    id: number;
    addon_barcode?: string | null;
    name: string;
    addon_type: string;
    quantity: number;
    price: number;
    total_price: number;
    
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
    ticket_qr_ref?: string | null;
    addons?: AddonItem[];
};

export type TicketPdfInput = {
    customerName: string;
    bookingRef: string;
    ticketQrRef: string;
    amount: string;
    currency?: string | null;
    paymentDate: string;
    eventProductInfo: TicketProductInfo[];
    showTitle?: string;
    ticketSummary?: string;
};