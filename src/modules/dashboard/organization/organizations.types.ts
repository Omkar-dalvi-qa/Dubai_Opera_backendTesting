export interface Organization {
  id: string;
  name: string;
  code: string | null;
  base_currency: string | null;
  timezone: string | null;
  address_line1: string | null;
  city: string | null;
  country: string | null;
  phone_primary: string | null;
  active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllOrganizationsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface OrganizationPayload {
  name: string;
  code?: string | null;
  base_currency?: string | null;
  timezone?: string | null;
  address_line1?: string | null;
  city?: string | null;
  country?: string | null;
  phone_primary?: string | null;
  active?: boolean;
}

export type UpdateOrganizationPayload = Partial<OrganizationPayload>;

