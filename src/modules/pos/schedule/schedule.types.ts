export interface Schedule {
  id: number;
  date: string;
  day_of_week: string;
}

export interface ProductTimeSlot {
  id: number;
  start_time: string;
  end_time: string;
  price_card_id: number | null;
  price: number;
  ticket_class_id: number;
  ticket_type_id: number;
  ticket_class_name: string;
  ticket_type_name: string;
  remaining: number | null;
  percent_filled: number | null;
  label: string | null;
}
