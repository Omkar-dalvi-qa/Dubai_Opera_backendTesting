export interface Country {
  id: string;
  name: string;
  code: string;
  iso_code: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCountryPayload {
  name: string;
  code: string;
  iso_code?: string | null;
  is_active?: boolean;
}

export interface UpdateCountryPayload {
  name?: string;
  code?: string;
  iso_code?: string | null;
  is_active?: boolean;
}

