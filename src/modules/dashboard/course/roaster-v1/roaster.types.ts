export type ScheduleType = 'ROLE' | 'PRIVATE_SESSION' | 'BREAK';

export interface CreateScheduleSlot {
  instructor_id: number;
  start_time: string;
  end_time: string;
}

export interface CreateSchedulePayload {
  business_unit_id: number;
  date: string;
  schedule_type: ScheduleType;
  slots: CreateScheduleSlot[];
  instructor_role_id?: number;
  course_id?: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  customer_country_code?: string;
  is_paid?: boolean;
}

export interface MoveBlockPayload {
  old_block_id: number;
  new_start_time: string;
  new_instructor_id: number;
  interval: number;
}

export interface CopyTemplateToDatePayload {
  business_unit_id: number;
  date: string;
}
