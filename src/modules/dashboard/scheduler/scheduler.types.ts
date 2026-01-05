// import { Schedule } from "@/modules/pos/schedule/schedule.types";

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
  business_unit_id: number;
  sale_channel_id?: number;
  product_id?: number;
  date_from?: string;
  date_to?: string;
}

export interface ScheduleWithDetails {
  id: number;
  business_unit_id: number;
  sale_channel_id?: number;
  product_id: number;
  date: Date;
  days_of_week: string;
  time_slots: number;
  pricing_rule_id?: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  product: {
    id: number;
    name: string;
    description?: string;
  };
  product_time_slot: {
    id: number;
    time_slot_range: {
      id: number;
      start_time: string | null;
      end_time: string | null;
    };
  };
  business_unit: {
    id: number;
    name: string;
  };
  sale_channel?: {
    id: number;
    name: string;
  };
  price_card?: {
    id: number;
    name: string;
    color: string;
  } | null;
}

export interface GetSchedulesResponse {
  schedules: Schedule[];
  currentPage: number;
  totalPages: number;
  pageSize: number;
}
export interface Schedule {
  id: number;
  date: string;
  day_of_week: string;
}

export interface CreateSchedulePayload {
  business_unit_id: number;
  sale_channel_id: number;
  product_id: number;
  days_of_week: string[];
  time_slots: number[]; // Array of product time slot IDs
  date_from: string;
  date_to: string;
  pricing_rule_id?: number;
}

export interface GetSchedulesGridQuery {
  business_unit_id: number;
  date: string; // Single date in YYYY-MM-DD format
  sale_channel_id?: number;
}

export interface GetScheduleDatesQuery {
  business_unit_id: number;
}

export interface GetScheduleDatesResponse {
  dates: string[]; // Distinct schedule dates in YYYY-MM-DD format
}

export interface ScheduleTimeRange {
  start_time: string; // HH:mm format
  end_time: string; // HH:mm format
  color: string; // Hex color from price card (e.g., '#e74c3c')
  schedule_id?: number; // Schedule ID for direct updates
  is_active?: boolean; // Schedule active status
}

export interface ScheduleGridProduct {
  id: number;
  name: string;
  color: string; // Hex color from price card
  timeRanges: ScheduleTimeRange[]; // Time ranges instead of pre-filled slots
  isActive?: boolean;
}

export interface ScheduleGridSaleChannel {
  id: number;
  name: string;
  isCollapsed?: boolean;
  isActive?: boolean;
  products: ScheduleGridProduct[];
}

export interface GetSchedulesGridResponse {
  saleChannels: ScheduleGridSaleChannel[];
}

export interface ScheduleDateRangeResponse {
  minDate: string; // ISO date string
  maxDate: string; // ISO date string
  count: number;
  allDates: string[]; // Array of ISO date strings
  allDatesWithScheduleIds?: Array<{
    date: string; // ISO date string
    scheduleIds: number[]; // Array of schedule IDs for this date
  }>;
}

export interface CreateSchedulePayloadWithConfigurations {
  business_unit_id: number;
  product_id: number;
  sale_channel_id: number;
  configurations: {
    date_from: string;
    date_to: string;
    config: {
      day_of_week: string;
      time_slot_id: number;
      price_card_id: number;
    }[];
  }[];
}

export interface BuildDateRangeConfigurationsPayload {
  business_unit_id: number;
  sale_channel_id: number;
  product_id: number;
  selected_product_timeslot_ids: number[];
  selected_days_of_week: string[];
  config_from_date: string;
  config_to_date: string; 
  default_price_card_id: number;
}
