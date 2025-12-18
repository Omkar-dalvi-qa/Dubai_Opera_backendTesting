export interface Schedule {
  id: string;
  date: string;
  day_of_week: string;
}

export interface ProductTimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  price_card_id: string | null;
  price: number;
  ticket_class_id: string;
  ticket_type_id: string;
  ticket_class_name: string;
  ticket_type_name: string;
  remaining: number | null;
  percent_filled: number | null;
  label: string | null;
}
