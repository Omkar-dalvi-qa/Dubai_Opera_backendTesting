export interface Timezone {
  id: number;
  name: string;
  country_id: number | null;
  abbreviation: string;
  is_dst: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTimezonePayload {
  name: string;
  country_id?: number;
  abbreviation: string;
  is_dst: boolean;
  is_active?: boolean;
}

export interface UpdateTimezonePayload {
  name?: string;
  country_id?: number;
  abbreviation?: string;
  is_dst?: boolean;
  is_active?: boolean;
}

