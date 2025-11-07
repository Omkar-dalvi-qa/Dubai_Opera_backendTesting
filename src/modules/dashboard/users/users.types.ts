export interface User {
  id: string;
  organization_id: string;
  business_unit_id: string;
  location_id: string;
  role_id: string;
  username: string;
  email: string;
  mobile: string;
  first_name: string;
  last_name: string;
  password: string;
  password_confirm: string;
  is_verified: boolean;
  is_active: boolean;
  is_deleted: boolean;
  meta: Record<string, any>;
  last_login: Date;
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
