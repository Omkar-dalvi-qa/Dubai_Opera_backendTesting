export interface TimeSlotRange {
  id: number;
  start_time: Date;
  end_time: Date;
  distribution: {
    id: number;
    business_unit_id: number;
    location_id: number | null;
    sub_location_id: number | null;
    is_active: boolean;
  }[];
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllTimeSlotRangesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
  filters?: Record<string, unknown>;
  is_active?: boolean;
}

export interface TimeSlotRangePayload {
  start_time: string;
  end_time: string;
  distribution: {
    business_unit_id: number;
    location_id?: number | null;
    sub_location_id?: number | null;
    is_active: boolean;
  }[];
  is_active?: boolean;
  isCopyMode?: boolean;
}

export type UpdateTimeSlotRangePayload = Partial<TimeSlotRangePayload>;

