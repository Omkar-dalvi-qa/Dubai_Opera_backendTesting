export interface Location {
  id: number;
  business_unit_id: number;
  name: string;
  code: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  latitude: string | null;
  longitude: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateLocationPayload {
  business_unit_id: number;
  name: string;
  code?: string | null;
  city_id?: number | null;
  country_id?: number | null;
  timezone_id?: number | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  is_active?: boolean;
  tax_type_id?: number[];

  // new keys
  registration_number?: string | null;
  phone_primary?: string | null;
  phone_country_code?: string | null;
  email_primary?: string | null;
  logo_url?: string | null;
  description?: string | null;
  address_line1?: string | null;

  capacity_type?: 'FIXED' | 'FLEXIBLE';
  cumulative_capacity?: number;

  classes?: {
    ticket_class_id: number;
    sort_order?: number;
    fixed_capacity?: number;
    is_active: boolean;
  }[];
}

export interface UpdateLocationPayload {
  business_unit_id?: number;
  name?: string;
  code?: string | null;
  city_id?: number | null;
  country_id?: number | null;
  timezone_id?: number | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  is_active?: boolean;
  tax_type_id?: number[];

  // new keys
  registration_number?: string | null;
  phone_primary?: string | null;
  phone_country_code?: string | null;
  email_primary?: string | null;
  logo_url?: string | null;
  description?: string | null;
  address_line1?: string | null;

  capacity_type?: 'FIXED' | 'FLEXIBLE';
  cumulative_capacity?: number;

  classes?: {
    ticket_class_id?: number;
    sort_order?: number;
    fixed_capacity?: number;
    is_active?: boolean;
  }[];
}

