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
  is_active?: boolean;
}

export interface UpdateEventSeasonPayload {
  name?: string;
  description?: string | null;
  is_active?: boolean;
}
