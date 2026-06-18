import { Prisma } from '@prisma/client';

export type AddonReportQuery = {
  business_unit_id?: number;
  user_id?: number;
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  created_at_min?: string;
  created_at_max?: string;
  is_all?: string;
};

export type AddonReportRow = {
  order_number: string;
  addon_barcode: string;
  addon_name: string;
  addon_quantity: number;
  status_reason: string | number;
  addon_amount: number;
  transaction_date: string;
  transaction_time: string;
  visit_date?: string;
  visit_time?: string;
  customer_name: string;
  customer_email: string;
  product_name: string;
  sku: string;
  ticket_class: string;
  business_unit: string;
  location: string;
  sub_location: string;
  sold_price: number;
  quantity: number;
  discount_name: string;
  discount_type: string;
  discount_amount: number;
  gross_amount: number;
  tax_amount: number;
  net_price: number;
  mode_of_payment: string;
  source: string;
  terminal_name: string;
  cashier_name: string;
  payment_notes: string;
  transaction_status: string;
};

export type AddonReportDbRow = Prisma.reservation_item_addonsGetPayload<{
  select: {
    id: true;
    addon_barcode: true;
    quantity: true;
    total_price: true;
    redeemed_quantity: true;
    addon: { select: { name: true } };
    product: {
      select: {
        name: true;
        sku: true;
        business_unit: { select: { name: true } };
        location: { select: { name: true } };
        sub_location: { select: { name: true } };
      };
    };
    reservation_item: {
      select: {
        quantity: true;
        unit_price: true;
        tax_amount: true;
        product_id: true;
        date: true;
        start_time: true;
        ticket_class: { select: { name: true } };
        schedule: {
          select: {
            start_datetime: true;
            product_time_slot: {
              select: {
                time_slot_range: { select: { start_time: true } };
              };
            };
            eventConfigs: {
              select: { start_datetime: true };
            };
          };
        };
      };
    };
    reservation: {
      select: {
        order_number: true;
        customer_name: true;
        email: true;
        source: true;
        user: { select: { first_name: true; last_name: true } };
        terminal: { select: { name: true } };
        offers_logs: {
          select: {
            offer_name: true;
            value_type: true;
            discount_amount: true;
            product_id: true;
          };
        };
        transactions: {
          select: {
            payment_date: true;
            payment_status: true;
            payment_notes: true;
            payment_mode: { select: { name: true } };
            user: { select: { first_name: true; last_name: true } };
            terminal: { select: { name: true } };
          };
        };
      };
    };
  };
}>;
