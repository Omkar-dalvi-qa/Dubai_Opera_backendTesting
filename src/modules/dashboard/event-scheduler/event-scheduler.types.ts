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
};
