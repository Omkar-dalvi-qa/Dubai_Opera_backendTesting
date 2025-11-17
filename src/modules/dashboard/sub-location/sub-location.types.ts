export interface SubLocation {
  id: string;
  location_id: string;
  name: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllSubLocationsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  location_id?: string | undefined;
}

export interface SubLocationPayload {
  location_id: string;
  name: string;
  is_active?: boolean;
}

export type UpdateSubLocationPayload = Partial<SubLocationPayload>;

