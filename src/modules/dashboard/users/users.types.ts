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
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface CreateUserPayload {
  organization_id: string;
  role_id: string;
  username: string;
  password: string;
  password_confirm: string;
  business_unit_id?: string | null;
  location_id?: string | null;
  sub_location_id?: string | null;
  email?: string | null;
  mobile?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  is_verified?: boolean;
  is_active?: boolean;
  meta?: Record<string, any> | null;
}

export interface UpdateUserPayload {
  organization_id?: string;
  role_id?: string;
  username?: string;
  password?: string;
  password_confirm?: string;
  business_unit_id?: string | null;
  location_id?: string | null;
  sub_location_id?: string | null;
  email?: string | null;
  mobile?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  is_verified?: boolean;
  is_active?: boolean;
  meta?: Record<string, any> | null;
}
