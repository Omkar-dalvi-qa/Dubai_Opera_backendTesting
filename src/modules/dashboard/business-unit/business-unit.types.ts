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
  organization_id: string;
  name: string;
  code?: string | null;
  description?: string | null;
  address_line1?: string | null;
  city?: string | null;
  country?: string | null;
  timezone?: string | null;
  phone_primary?: string | null;
  is_franchise?: boolean;
  is_active?: boolean;
}

export interface UpdateBusinessUnitPayload {
  organization_id?: string;
  name?: string;
  code?: string | null;
  description?: string | null;
  address_line1?: string | null;
  city?: string | null;
  country?: string | null;
  timezone?: string | null;
  phone_primary?: string | null;
  is_franchise?: boolean;
  is_active?: boolean;
}

