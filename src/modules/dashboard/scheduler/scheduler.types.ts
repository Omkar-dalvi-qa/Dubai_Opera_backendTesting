export interface ProductTimeSlot {
  id: number;
  label: string;
  value: string;
  start_time: string;
  end_time: string;
}

export interface ProductTimeSlotsResponse {
  product: {
    id: number;
    name: string;
  };
  timeSlots: ProductTimeSlot[];
}

export interface GetSchedulesQuery {
  business_unit_id: string;
  sale_channel_id?: string;
  date_from?: string;
  date_to?: string;
}

export interface ScheduleWithDetails {
  id: string;
  business_unit_id: string;
  sale_channel_id?: string;
  product_id: string;
  date: Date;
  days_of_week: string;
  time_slots: number;
  pricing_rule_id?: number;
  created_at: Date;
  updated_at: Date;
  product: {
    id: string;
    name: string;
    description?: string;
  };
  time_slot_range: {
    id: number;
    start_time: string | null;
    end_time: string | null;
  };
  business_unit: {
    id: string;
    name: string;
  };
  sale_channel?: {
    id: string;
    name: string;
  };
}

export interface GetSchedulesResponse {
  schedules: ScheduleWithDetails[];
  total: number;
}

export interface CreateSchedulePayload {
  business_unit_id: string;
  sale_channel_id: string;
  product_id: string;
  days_of_week: string[];
  time_slots: number[]; // Array of time slot IDs
  date_from: string;
  date_to: string;
  pricing_rule_id?: number;
}
