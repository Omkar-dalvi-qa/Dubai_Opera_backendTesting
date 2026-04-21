export interface SubLocation {
  id: number;
  location_id: number;
  name: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSubLocationPayload {
  location_id: number;
  name: string;
  is_active?: boolean;
  code?: string | null;
  description?: string | null;
  registration_number?: string | null;
  phone_primary?: string | null;
  phone_country_code?: string | null;
  email_primary?: string | null;

  capacity_type?: 'FIXED' | 'FLEXIBLE';
  cumulative_capacity?: number;

  classes?: {
    ticket_class_id: number;
    sort_order?: number;
    fixed_capacity?: number;
    is_active: boolean;
  }[];
}

export interface UpdateSubLocationPayload {
  location_id?: number;
  name?: string;
  is_active?: boolean;
  code?: string | null;
  description?: string | null;
  registration_number?: string | null;
  phone_primary?: string | null;
  phone_country_code?: string | null;
  email_primary?: string | null;

  capacity_type?: 'FIXED' | 'FLEXIBLE';
  cumulative_capacity?: number;

  classes?: {
    ticket_class_id?: number;
    sort_order?: number;
    fixed_capacity?: number;
    is_active?: boolean;
  }[];
}

