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
  is_standing_section?: boolean;
  standing_id?: string | null;
  standing_name?: string | null;
  /** Shared booking group id for multi-seat group selection in the editor. */
  seat_group_id?: string | null;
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

export type SbLayoutDataPayload = {
  schedule_id?: number | null;
  label?: string;
  currency_code?: string | null;
  seats: SbLayoutSeatPayload[];
  geometry: SbLayoutGeometryPayload[];
  seat_classes?: SbLayoutSeatClassPayload[];
  blocked_seats?: { seat_id: string; blocked_reason?: string }[];
};

export type SaveSbLayoutBody = SbLayoutDataPayload;
