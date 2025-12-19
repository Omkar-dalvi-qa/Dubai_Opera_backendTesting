export interface Organization {
  id: number;
  name: string;
  code: string | null;
  base_currency: string | null;
  timezone_id: number | null;
  address_line1: string | null;
  phone_primary: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllOrganizationsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
}

export interface OrganizationPayload {
  name: string;
  code?: string | null;
  registration_number?: string | null;
  description?: string | null;
  logo_url?: string | null;
  base_currency?: string | null;
  timezone_id?: number | null;
  address_line1?: string | null;
  phone_primary?: string | null;
  email_primary?: string | null;
  is_active?: boolean;
}

export type UpdateOrganizationPayload = Partial<OrganizationPayload>;

