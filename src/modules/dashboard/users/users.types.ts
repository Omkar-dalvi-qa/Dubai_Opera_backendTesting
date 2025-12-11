import { Prisma } from "@prisma/client";

export interface User {
  id: string;
  organization_id: string;
  business_unit_id: string | null;
  location_id: string | null;
  sub_location_id: string | null;
  role_id: string;
  username: string;
  email: string | null;
  mobile: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: Date | null;
  date_of_joining: Date | null;
  employee_id: string | null;
  employment_type_id: string | null;
  designation_id: string | null;
  department_id: string | null;
  address: string | null;
  city_id: string | null;
  country_id: string | null;
  is_verified: boolean;
  is_active: boolean;
  is_deleted: boolean;
  meta: Record<string, any> | null;
  last_login: Date | null;
  created_at: Date;
  updated_at: Date;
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
  organization_id: string;
  role_id: string;
  username: string;
  password: string;
  password_confirm?: string;
  email?: string | null;
  mobile?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  date_of_birth?: Date | string | null;
  date_of_joining?: Date | string | null;
  employee_id?: string | null;
  employment_type_id?: string | null;
  designation_id?: string | null;
  department_id?: string | null;
  address?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  is_verified?: boolean;
  is_active?: boolean;
  meta?: Record<string, any> | typeof Prisma.JsonNull;
  expertise?: string[];
  data_scope?: {
    business_unit: string;
    location: string;
    sub_location: string;
  }[];
}

export interface GetBookmarkResponse {
  bookmarks: string[];
}

export interface UpdateBookmarkPayload {
  bookmarks: string[];
}

export interface UpdateUserPayload {
  organization_id?: string;
  role_id?: string;
  username?: string;
  password?: string;
  password_confirm?: string;
  business_unit_id?: string[] | null;
  location_id?: string | null;
  sub_location_id?: string | null;
  email?: string | null;
  mobile?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  date_of_birth?: Date | string | null;
  date_of_joining?: Date | string | null;
  employee_id?: string | null;
  employment_type_id?: string | null;
  designation_id?: string | null;
  department_id?: string | null;
  address?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  is_verified?: boolean;
  is_active?: boolean;
  meta?: Record<string, any> | null;
  expertise?: string[];
  data_scope?: {
    business_unit: string;
    location: string;
    sub_location: string;
  }[];
}

export interface GetBookmarkResponse {
  bookmarks: string[];
}

export interface UpdateBookmarkPayload {
  bookmarks: string[];
}
