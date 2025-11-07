export interface Role {
  id: string;
  organization_id: string;
  business_unit_id: string | null;
  name: string;
  description: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllRolesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface RolePayload {
  organization_id: string;
  business_unit_id?: string | null;
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export type UpdateRolePayload = Partial<RolePayload>;

