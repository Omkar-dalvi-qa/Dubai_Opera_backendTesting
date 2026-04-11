/** Row for event scheduler sidebar (`GET .../event-scheduler/events`). */
export type EventSchedulerEventProductRow = {
  id: number;
  business_unit_id: number;
  name: string;
  description: string;
  price_card_id: number | null;
  duration: number;
};

/** One occurrence row for the week grid (`GET .../event-scheduler/configs`). */
export type EventSchedulerConfigRow = {
  id: number;
  product_id: number;
  business_unit_id: number;
  name: string | null;
  description: string | null;
  price_card_id: number;
  start_time: string;
  end_time: string;
  layout_id: number | null;
  date: string;
  capacity: number | null;
  is_seat_booking_enabled: boolean;
  registration_start_date: string | null;
  registration_end_date: string | null;
  is_active: boolean;
};

/** Body for `POST /dashboard/event-scheduler/occurrences` (event scheduler v1 dialog). */
export type CreateSchedulerOccurrenceBody = {
  business_unit_id: number;
  screen_id: number;
  product_id: number;
  /** `YYYY-MM-DD` (UTC calendar day, same as grid). */
  date: string;
  /** `HH:mm` wall times, UTC components on reference date (matches `time_slot_range` + grid). */
  start_time: string;
  end_time: string;
  name?: string | null;
  description?: string | null;
  price_card_id: number;
  layout_id?: number | null;
  capacity?: number | null;
  is_seat_booking_enabled?: boolean;
  /** `YYYY-MM-DD` or null */
  registration_start_date?: string | null;
  registration_end_date?: string | null;
  is_active?: boolean;
};

export type CreateSchedulerOccurrenceResult = {
  id: number;
  time_slot_range_id: number;
  schedule_id: number;
};
