export interface SubLocation {
  id: string;
  location_id: string;
  name: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSubLocationPayload {
  location_id: string;
  name: string;
  is_active?: boolean;
}

export interface UpdateSubLocationPayload {
  location_id?: string;
  name?: string;
  is_active?: boolean;
}

