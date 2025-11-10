export interface TimeSlotRange {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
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
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface TimeSlotRangePayload {
  name: string;
  start_time: string;
  end_time: string;
  is_active?: boolean;
}

export type UpdateTimeSlotRangePayload = Partial<TimeSlotRangePayload>;

