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
  price_card_id: number | null;
  price_card_name: string | null;
  start_time: string;
  end_time: string;
  layout_id: number | null;
  layout_name: string | null;
  date: string;
  is_seat_booking_enabled: boolean;
  registration_start_date: string | null;
  registration_end_date: string | null;
  is_active: boolean;
  /** DET performance identifier for this occurrence (optional). */
  det_performance_code: string | null;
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
  /** @deprecated Occurrence pricing uses `event_pricing` + `event_pricing_schedule`; ignored when saving. */
  price_card_id?: number | null;
  layout_id: number;
  is_seat_booking_enabled?: boolean;
  /** `YYYY-MM-DD` or null */
  registration_start_date?: string | null;
  registration_end_date?: string | null;
  is_active?: boolean;
  /** Optional; trimmed empty becomes null. */
  det_performance_code?: string | null;
};

export type CreateSchedulerOccurrenceResult = {
  id: number;
  time_slot_range_id: number;
  schedule_id: number;
};

export type DeleteSchedulerOccurrenceResult = {
  id: number;
  schedule_id: number;
};

/**
 * PATCH body: `date` / `start_time` / `end_time` plus scoping ids are always sent;
 * other fields are optional and default from the existing `event_config` when omitted.
 */
export type UpdateSchedulerOccurrenceBody = {
  business_unit_id: number;
  screen_id: number;
  product_id: number;
  date: string;
  start_time: string;
  end_time: string;
} & Partial<
  Omit<
    CreateSchedulerOccurrenceBody,
    'business_unit_id' | 'screen_id' | 'product_id' | 'date' | 'start_time' | 'end_time'
  >
>;

/** Body for `POST /dashboard/event-scheduler/occurrences/copy`. */
export type CopySchedulerScheduleBody = {
  business_unit_id: number;
  screen_id: number;
  /** Source calendar day (`YYYY-MM-DD`, UTC grid day). */
  source_date: string;
  /** Distinct target days to copy into (same format); clashes are skipped per occurrence. */
  target_dates: string[];
};

export type CopySchedulerScheduleResult = {
  /** New `event_config` rows inserted. */
  created: number;
  /** Skipped because this screen already has an occurrence that day with overlapping wall time (any product). */
  skipped_clash: number;
  /** Skipped pairs where `target_date` equals `source_date`. */
  skipped_same_source_day: number;
  /** Occurrences on the source day used as templates. */
  source_templates: number;
};
