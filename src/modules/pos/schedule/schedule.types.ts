export interface Schedule {
  id: string;
  date: string;
  day_of_week: string;
}

export interface ProductTimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  price_card_id: string;
  price: number;
}
