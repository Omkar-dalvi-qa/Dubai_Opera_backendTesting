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

export interface GetAllLocationsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  business_unit_id?: string | undefined;
}

export interface LocationPayload {
  business_unit_id: string;
  name: string;
  code?: string | null;
  city?: string | null;
  country?: string | null;
  timezone?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  is_active?: boolean;
}

export type UpdateLocationPayload = Partial<LocationPayload>;

