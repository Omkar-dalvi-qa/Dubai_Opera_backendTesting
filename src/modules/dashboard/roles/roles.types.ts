export interface Role {
  id: string;
  organization_id: string | null;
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
  business_unit_id?: string | undefined;
}

export interface RolePayload {
  organization_id: string;
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export type UpdateRolePayload = Partial<RolePayload>;
