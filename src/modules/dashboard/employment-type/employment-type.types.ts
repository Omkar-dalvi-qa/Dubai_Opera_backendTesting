export interface EmploymentType {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateEmploymentTypePayload {
  name: string;
  description?: string;
  is_active?: boolean;
}

export interface UpdateEmploymentTypePayload {
  name?: string;
  description?: string;
  is_active?: boolean;
}

