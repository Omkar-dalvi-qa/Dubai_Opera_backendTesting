import { Prisma } from "@prisma/client";

export interface User {
  id: number;
  organization_id: number;
  business_unit_id: number | null;
  location_id: number | null;
  sub_location_id: number | null;
  role_id: number;
  username: string;
  email: string | null;
  mobile: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: Date | null;
  date_of_joining: Date | null;
  is_verified: boolean;
  is_active: boolean;
  is_deleted: boolean;
  meta: Record<string, any> | null;
  last_login: Date | null;
  created_at: Date;
  updated_at: Date;
  is_instructor: boolean;
  // instructor fields
  phone: string | null;
  bio: string | null;
  image_url: string | null;
  location: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  github_url: string | null;
  website_url: string | null;
  years_experience: number | null;
  languages: string[];
  sort_order_skills: number | null;
  sort_order_education: number | null;
  sort_order_certifications: number | null;
  sort_order_work_experience: number | null;
}

export interface GetAllUsersParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
}

export interface CreateUserPayload {
  organization_id: number;
  role_id: number;
  username: string;
  password: string;
  password_confirm?: string;
  email?: string | null;
  mobile?: string | null;
  mobile_country_code?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  date_of_birth?: Date | string | null;
  date_of_joining?: Date | string | null;
  is_verified?: boolean;
  is_active?: boolean;
  gender_id?: string | null;
  employment_type_id?: string | null;
  designation?: string | null;
  employee_id?: string | null;
  department?: string | null;
  address?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  meta?: Record<string, any> | typeof Prisma.JsonNull;
  expertise?: string[];
  data_scope?: {
    business_unit: number;
    location: number | null;
    sub_location: number | null;
  }[];
  is_instructor?: boolean;
  is_pos_user?: boolean;
  is_supervisor?: boolean;
  // instructor fields (note: business_unit_id in schema is a direct field, not the data_scope array)
  instructor_business_unit_id?: number | null;
  phone?: string | null;
  bio?: string | null;
  image_url?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  twitter_url?: string | null;
  github_url?: string | null;
  website_url?: string | null;
  years_experience?: number | null;
  languages?: string[];
  sort_order_skills?: number | null;
  sort_order_education?: number | null;
  sort_order_certifications?: number | null;
  sort_order_work_experience?: number | null;
  shift_start_time?: string | null; // "HH:MM" format
  shift_end_time?: string | null; // "HH:MM" format
  // instructor-related arrays
  instructor_skills?: CreateInstructorSkillPayload[];
  instructor_educations?: CreateInstructorEducationPayload[];
  instructor_certifications?: CreateInstructorCertificationPayload[];
  instructor_work_experiences?: CreateInstructorWorkExperiencePayload[];
}

export interface GetBookmarkResponse {
  bookmarks: string[];
}

export interface UpdateBookmarkPayload {
  bookmarks: string[];
}

export interface UpdateUserPayload {
  organization_id?: number;
  role_id?: number;
  username?: string;
  password?: string;
  password_confirm?: string;
  business_unit_id?: number[] | null;
  location_id?: number | null;
  sub_location_id?: number | null;
  email?: string | null;
  mobile?: string | null;
  mobile_country_code?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  date_of_birth?: Date | string | null;
  date_of_joining?: Date | string | null;
  is_verified?: boolean;
  is_active?: boolean;
  gender_id?: string | null;
  employment_type_id?: string | null;
  designation?: string | null;
  employee_id?: string | null;
  department?: string | null;
  address?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  meta?: Record<string, any> | null;
  expertise?: string[];
  data_scope?: {
    business_unit: number;
    location: number | null;
    sub_location: number | null;
  }[];
  is_instructor?: boolean;
  is_pos_user?: boolean;
  is_supervisor?: boolean;
  // instructor fields (note: business_unit_id above is for data_scope array, this is for direct user field)
  instructor_business_unit_id?: number | null;
  phone?: string | null;
  bio?: string | null;
  image_url?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  twitter_url?: string | null;
  github_url?: string | null;
  website_url?: string | null;
  years_experience?: number | null;
  languages?: string[];
  sort_order_skills?: number | null;
  sort_order_education?: number | null;
  sort_order_certifications?: number | null;
  sort_order_work_experience?: number | null;
  shift_start_time?: string | null; // "HH:MM" format
  shift_end_time?: string | null; // "HH:MM" format
  // instructor-related arrays (with optional id and is_active for updates)
  instructor_skills?: (CreateInstructorSkillPayload & { id?: number; is_active?: boolean })[];
  instructor_educations?: (CreateInstructorEducationPayload & { id?: number; is_active?: boolean })[];
  instructor_certifications?: (CreateInstructorCertificationPayload & { id?: number; is_active?: boolean })[];
  instructor_work_experiences?: (CreateInstructorWorkExperiencePayload & { id?: number; is_active?: boolean })[];
}

// Instructor-related types
export interface InstructorSkill {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  level: string | null;
  sort_order: number | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface InstructorEducation {
  id: number;
  user_id: number;
  school_name: string;
  degree: string | null;
  field_of_study: string | null;
  start_date: Date | null;
  end_date: Date | null;
  sort_order: number | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface InstructorCertification {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  url: string | null;
  expiration_date: Date | null;
  issue_date: Date | null;
  sort_order: number | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface InstructorWorkExperience {
  id: number;
  user_id: number;
  company_name: string;
  position: string | null;
  start_date: Date | null;
  end_date: Date | null;
  description: string[];
  sort_order: number | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateInstructorSkillPayload {
  name: string;
  description?: string | null;
  level?: string | null;
  sort_order?: number | null;
}

export interface UpdateInstructorSkillPayload {
  name?: string;
  description?: string | null;
  level?: string | null;
  sort_order?: number | null;
  is_active?: boolean;
}

export interface CreateInstructorEducationPayload {
  school_name: string;
  degree?: string | null;
  field_of_study?: string | null;
  start_date?: Date | string | null;
  end_date?: Date | string | null;
  sort_order?: number | null;
}

export interface UpdateInstructorEducationPayload {
  school_name?: string;
  degree?: string | null;
  field_of_study?: string | null;
  start_date?: Date | string | null;
  end_date?: Date | string | null;
  sort_order?: number | null;
  is_active?: boolean;
}

export interface CreateInstructorCertificationPayload {
  name: string;
  description?: string | null;
  url?: string | null;
  expiration_date?: Date | string | null;
  issue_date?: Date | string | null;
  sort_order?: number | null;
}

export interface UpdateInstructorCertificationPayload {
  name?: string;
  description?: string | null;
  url?: string | null;
  expiration_date?: Date | string | null;
  issue_date?: Date | string | null;
  sort_order?: number | null;
  is_active?: boolean;
}

export interface CreateInstructorWorkExperiencePayload {
  company_name: string;
  position?: string | null;
  start_date?: Date | string | null;
  end_date?: Date | string | null;
  description?: string[];
  sort_order?: number | null;
}

export interface UpdateInstructorWorkExperiencePayload {
  company_name?: string;
  position?: string | null;
  start_date?: Date | string | null;
  end_date?: Date | string | null;
  description?: string[];
  sort_order?: number | null;
  is_active?: boolean;
}
