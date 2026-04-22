export interface EventSchedulerBlockDto {
  schedule_id: number;
  event_config_id: number;
  product_id: number;
  product_name: string;
  date: string;
  start_time: string;
  end_time: string;
  occurrence_name: string | null;
  layout_label: string | null;
}
