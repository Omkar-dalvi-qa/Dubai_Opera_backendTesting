export interface City {
  id: string;
  name: string;
  country_id: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCityPayload {
  name: string;
  country_id: string;
  is_active?: boolean;
}

export interface UpdateCityPayload {
  name?: string;
  country_id?: string;
  is_active?: boolean;
}

