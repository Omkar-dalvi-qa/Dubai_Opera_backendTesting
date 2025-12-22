export interface CreateTransactionPayload {
  customer_name: string;
  email: string;
  phone: string;
  payment_mode_id: string;
  terminal_id: string;
  payment_notes: string;
}

export interface UpsertReservationPayload {
  reservation_id?: number;
  customer_name: string;
  email: string;
  phone: string;
  reservation_items: ReservationItem[];
  // External distributor fields (optional)
  source?: 'DIRECT' | 'EXTERNAL';
  external_distributor_id?: string;
}

export interface Addon {
  id: number;
  name: string;
  image_url: string;
  price: number;
}

export interface ReservationItem {
  product_id: string;
  schedule_id: string | null;
  name: string;
  description: string | null;
  short_description: string | null;
  ticket_class: {
    id: string;
    name: string;
  };
  ticket_type: {
    id: string;
    name: string;
  };
  price: number;
  images: string[];
  currency: {
    id: string;
    name: string;
    code: string;
    symbol: string;
    has_time_slots: boolean;
    has_addons: boolean;
  };
  quantity: number;
  is_deleted: boolean;
  time_slot_label?: string;
  selected_addons: {
    id: number;
    quantity: number;
    price: number;
  }[];
}
