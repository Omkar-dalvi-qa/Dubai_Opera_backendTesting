export interface Schedule {
  id: number;
  date: string;
  day_of_week: string;
}

export interface ProductTimeSlot {
  id: number;
  start_time: string;
  end_time: string;
  price_card_id: number | null;
  price: number;
  ticket_class_id: number;
  ticket_type_id: number;
  ticket_class_name: string;
  ticket_type_name: string;
  remaining: number | null;
  percent_filled: number | null;
  label: string | null;
}

export interface CourseDetails {
  description: string | null;
  min_age: number | null;
  max_age: number | null;
  skill_level: string | null;
  prerequisites: string[];
  format: string | null;
  learning_objectives: string[];
  materials_included: string[];
  materials_required: string[];
  accessibility_notes: string | null;
  is_virtual: boolean;
  meeting_link: string | null;
  meeting_platform: string | null;
  max_capacity: number | null;
  instructor_notes: string | null;
  participant_notes: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_start: string | null;
  registration_end: string | null;
  total_days: number | null;
  course_type: string | null;
  days_of_week: string[];
}
