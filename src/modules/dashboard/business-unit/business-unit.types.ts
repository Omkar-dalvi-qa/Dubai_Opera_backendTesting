export interface BusinessUnit {
  id: string;
  organization_id: string;
  name: string;
  code: string | null;
  description: string | null;
  address_line1: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  phone_primary: string | null;
  is_franchise: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateBusinessUnitPayload {
  name: string;
  code?: string | null;
  description?: string | null;
  address_line1?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  timezone_id?: string | null;
  phone_primary?: string | null;
  is_franchise?: boolean;
  is_active?: boolean;
  roles: string[];
  tax_type_id?: string[] ;
}

export interface UpdateBusinessUnitPayload {
  name?: string;
  code?: string | null;
  description?: string | null;
  address_line1?: string | null;
  city_id?: string | null;
  country_id?: string | null;
  timezone_id?: string | null;
  phone_primary?: string | null;
  is_franchise?: boolean;
  is_active?: boolean;
  roles: string[];
  tax_type_id?: string[] ;
}

