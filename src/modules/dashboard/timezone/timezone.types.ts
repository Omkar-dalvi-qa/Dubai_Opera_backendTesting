export interface Timezone {
  id: string;
  name: string;
  abbreviation: string;
  is_dst: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTimezonePayload {
  name: string;
  abbreviation: string;
  is_dst: boolean;
  is_active?: boolean;
}

export interface UpdateTimezonePayload {
  name?: string;
  abbreviation?: string;
  is_dst?: boolean;
  is_active?: boolean;
}

