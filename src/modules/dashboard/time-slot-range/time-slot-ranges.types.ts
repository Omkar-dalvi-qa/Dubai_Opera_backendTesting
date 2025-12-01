export interface TimeSlotRange {
  id: number;
  start_time: Date;
  end_time: Date;
  distribution: {
    id: string;
    business_unit_id: string;
    location_id: string;
    sub_location_id: string;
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
  business_unit_id?: string;
  location_id?: string;
  sub_location_id?: string;
}

export interface TimeSlotRangePayload {
  start_time: string;
  end_time: string;
  distribution: {
    business_unit_id: string;
    location_id?: string;
    sub_location_id?: string;
    is_active: boolean;
  }[];
  is_active?: boolean;
}

export type UpdateTimeSlotRangePayload = Partial<TimeSlotRangePayload>;

