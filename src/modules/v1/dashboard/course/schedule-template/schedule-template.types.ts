export type ScheduleTemplateType = 'ROLE' | 'BREAK';

export interface CreateScheduleTemplateSlot {
  instructor_id: number;
  start_time: string;
  end_time: string;
  schedule_type: ScheduleTemplateType;
  instructor_role_id?: number;
}

export interface CreateScheduleTemplatePayload {
  business_unit_id: number;
  month: number;
  year: number;
  slots: CreateScheduleTemplateSlot[];
}

export interface MoveTemplateBlockPayload {
  old_block_id: number;
  new_start_time: string;
  new_instructor_id: number;
  interval: number;
  month: number;
  year: number;
}

export interface CopyScheduleTemplatePayload {
  business_unit_id: number;
  month: number;
  year: number;
  move_block?: {
    old_block_id: number;
    new_start_time: string;
    new_instructor_id: number;
    interval: number;
  };
}
