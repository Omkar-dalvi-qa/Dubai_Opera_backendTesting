/**
 * Course API type definitions
 * Request/response types for public course listing and detail endpoints
 */

export interface GetCoursesQuery {
  business_unit_id: number;
}

export interface CourseTimeSlot {
  id: number | null;
  start_time: string | null;
  end_time: string | null;
}

export interface CourseListItem {
  id: number;
  name: string;
  description: string | null;
  short_description: string | null;
  thumbnail_url: string | null;
  skill_level: string | null;
  format: string | null;
  start_date: Date | null;
  end_date: Date | null;
  registration_start: Date | null;
  registration_end: Date | null;
  total_days: number | null;
  course_type: string;
  max_capacity: number | null;
  days_of_week: string[];
  price: number;
  time_slots: CourseTimeSlot[];
}

export interface CourseModule {
  title: string | null;
  description: string | null;
  content: string | null;
  module_number: number;
  learning_objectives: string[] | null;
  resources: unknown;
  sort_order: number;
  is_active: boolean;
}

export interface CourseInstructor {
  id: number;
  name: string;
}

export interface CourseDetail extends Omit<CourseListItem, 'price'> {
  price: number | undefined;
  meeting_platform: string | null;
  prerequisites: string[] | null;
  learning_objectives: string[] | null;
  materials_included: string[] | null;
  materials_required: string[] | null;
  accessibility_notes: string | null;
  participant_notes: string | null;
  modules: CourseModule[];
  instructors: CourseInstructor[];
}
