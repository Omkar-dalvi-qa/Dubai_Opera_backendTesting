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
}

export interface GetBookmarkResponse {
  bookmarks: string[];
}

export interface UpdateBookmarkPayload {
  bookmarks: string[];
}
