export interface Designation {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateDesignationPayload {
  name: string;
  description?: string;
  is_active?: boolean;
}

export interface UpdateDesignationPayload {
  name?: string;
  description?: string;
  is_active?: boolean;
}

