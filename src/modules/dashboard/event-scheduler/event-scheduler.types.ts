/** Row for event scheduler sidebar (`GET .../event-scheduler/events`). */
export type EventSchedulerEventProductRow = {
  id: number;
  business_unit_id: number;
  name: string;
  description: string;
  price_card_id: number | null;
  duration: number;
  price_card_name: string | null;
  price_card_color: string | null;
};
