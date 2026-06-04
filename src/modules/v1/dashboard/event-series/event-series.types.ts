export interface GetAllEventSeriesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active: boolean | undefined;
  business_unit_id: number | null;
}

export interface CreateEventSeriesPayload {
  name: string;
  short_description?: string | null;
  description?: string | null;
  slug?: string | null;
  sort_order?: number;
  thumbnail_url?: string | null;
  business_unit_id: number;
  is_active?: boolean;
}

export interface UpdateEventSeriesPayload {
  name?: string;
  short_description?: string | null;
  description?: string | null;
  slug?: string | null;
  sort_order?: number;
  thumbnail_url?: string | null;
  business_unit_id?: number;
  is_active?: boolean;
}
