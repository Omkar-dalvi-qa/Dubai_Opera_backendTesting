export interface Role {
  id: number;
  organization_id: number | null;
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
  sort: string;
  is_limited: boolean;
  business_unit_id?: number | undefined;
  is_active?: boolean;
}

export interface RolePayload {
  organization_id: number;
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export type UpdateRolePayload = Partial<RolePayload>;
