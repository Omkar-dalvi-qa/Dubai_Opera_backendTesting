/** Payload for sbseat-layout editor (GET/POST `sblayout/:layoutId`). */

export type SbLayoutSeatPayload = {
  id?: number;
  row: number;
  name: string;
  col: number;
  ticket_class_id: number;
  status: number;
  seat_id: string;
  Xposition: number;
  Yposition: number;
  rotation?: number;
  is_table_seat?: boolean | null;
  is_round?: boolean;
  zone_id: string | null;
  zone_name: string | null;
  gate_id: string | null;
  gate_name: string | null;
  seat_type?: string;
  blocked_type_id?: number | null;
  blocked_type_name?: string | null;
  sale_channel_id?: number | null;
  sale_channel_code?: string | null;
  sale_channel_name?: string | null;
  is_standing_section?: boolean;
  standing_id?: string | null;
  standing_name?: string | null;
  /** Shared booking group id for multi-seat group selection in the editor. */
  seat_group_id?: string | null;
  blocked_until?: string | null;
};

export type SbLayoutGeometryPayload = {
  type: string;
  geometry: Record<string, unknown> & {
    id: string;
    x?: number;
    y?: number;
  };
};

export type SbLayoutSeatClassPayload = {
  class_id: number;
  class_name: string;
  class_color: string | null;
  price?: string;
  price_variants?: { name: string; price: string }[];
};

export type SbLayoutSeatAvailabilityEntry = {
  seat_status: 'RESERVED' | 'HOLD' | 'SOLD' | null;
  is_booked: boolean;
  is_reserved: boolean;
};

/** Blocked seat for a specific schedule (`seats.schedule_id` + `status = BLOCKED`). */
export type SbLayoutScheduleBlockedSeat = {
  seat_id: string;
  blocked_type_id?: number | null;
  blocked_type_name?: string | null;
  sale_channel_id?: number | null;
  sale_channel_code?: string | null;
  sale_channel_name?: string | null;
  blocked_until?: string | null;
};

export type SbLayoutDataPayload = {
  schedule_id?: number | null;
  label?: string;
  currency_code?: string | null;
  seats: SbLayoutSeatPayload[];
  geometry: SbLayoutGeometryPayload[];
  seat_classes?: SbLayoutSeatClassPayload[];
  blocked_seats?: { seat_id: string; blocked_reason?: string }[];
  /** Populated when `schedule_id` is set — blocked seats for that schedule only. */
  schedule_blocked_seats?: SbLayoutScheduleBlockedSeat[];
  /**
   * Per-seat booking overlay (keys = canvas `seat_id`).
   * Schedule view: that schedule only. Master view: union across all schedules
   * (drives per-seat protection of sold/reserved seats).
   */
  seat_availability?: Record<string, SbLayoutSeatAvailabilityEntry>;
  /** Event product used for booking overlay (from layout or `event_id` query). */
  event_product_id?: number | null;
  /** @deprecated Always false — master stays editable; sold/reserved seats are protected per seat. */
  event_seat_overlay_enabled?: boolean;
  /** Event product has bookings (any schedule). */
  booking_done?: boolean;
  bookingDone?: boolean;
  /** @deprecated Always false — master geometry edits are allowed with bookings. */
  layout_edit_locked?: boolean;
};

export type SaveSbLayoutBody = SbLayoutDataPayload;

/** Dev export: seat name, canvas seat id, and zone name for a layout. */
export type SbLayoutSeatExportItem = {
  seat_name: string;
  seat_id: string;
  zone_name: string | null;
};
