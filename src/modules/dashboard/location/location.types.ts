export interface Location {
  id: string;
  business_unit_id: string;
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
  business_unit_id: string;
  name: string;
  code?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  timezone_id?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  is_active?: boolean;
  tax_type_id?: string[];
}

export interface UpdateLocationPayload {
  business_unit_id?: string;
  name?: string;
  code?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  timezone_id?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  is_active?: boolean;
  tax_type_id?: string[];
}

