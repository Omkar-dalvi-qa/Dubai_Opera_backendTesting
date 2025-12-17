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
  reservation_item: ReservationItem[];
}

export interface Addon {
  id: number;
  name: string;
  image_url: string;
  price: number;
}

export interface ReservationItem {
  product_id: string;
  schedule_id: string;
  ticket_type_id: string;
  ticket_class_id: string;
  quantity: number;
  is_deleted: boolean;
  addons: Addon[];
}
