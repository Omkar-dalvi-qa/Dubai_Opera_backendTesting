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

export interface GetAllCountriesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
}

export interface CountryPayload {
  name: string;
  code: string;
  iso_code?: string | null;
  is_active?: boolean;
}

export type UpdateCountryPayload = Partial<CountryPayload>;

