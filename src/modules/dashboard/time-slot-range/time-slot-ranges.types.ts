export interface TimeSlotRange {
  id: number;
  name: string;
  start_time: Date;
  end_time: Date;
  business_unit_id: string | null;
  location_id: string | null;
  sub_location_id: string | null;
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
  business_unit_id?: string;
  location_id?: string;
  sub_location_id?: string;
}

export interface TimeSlotRangePayload {
  name: string;
  start_time: string;
  end_time: string;
  business_unit_id?: string | null;
  location_id?: string | null;
  sub_location_id?: string | null;
  is_active?: boolean;
}

export type UpdateTimeSlotRangePayload = Partial<TimeSlotRangePayload>;

