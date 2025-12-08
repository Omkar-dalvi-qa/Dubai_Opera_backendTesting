export interface Gender {
  id: string;
  name: string;
  code: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateGenderPayload {
  name: string;
  code?: string;
  is_active?: boolean;
}

export interface UpdateGenderPayload {
  name?: string;
  code?: string;
  is_active?: boolean;
}


