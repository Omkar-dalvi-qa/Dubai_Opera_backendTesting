export interface GetAllEventSeasonParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active: boolean | undefined;
}

export interface CreateEventSeasonPayload {
  name: string;
  description?: string | null;
  image_url?: string | null;
  sort_order?: number;
  is_active?: boolean;
  is_current?: boolean;
}

export interface UpdateEventSeasonPayload {
  name?: string;
  description?: string | null;
  image_url?: string | null;
  sort_order?: number;
  is_active?: boolean;
  is_current?: boolean;
}
