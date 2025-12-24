export interface Addon {
  id: number;
  name: string;
  description: string | null;
  is_required: boolean;
  image_url: string | null;
  price: number;
  sort_order: number;
  valid_from: Date | null;
  valid_to: Date | null;
  days_of_week: string[];
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllAddonsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
}

export interface CreateAddonPayload {
  name: string;
  description?: string | null;
  is_required?: boolean;
  image_url?: string | null;
  price?: number;
  sort_order?: number;
  valid_from?: Date | string | null;
  valid_to?: Date | string | null;
  days_of_week?: string[];
  is_active?: boolean;
}

export interface UpdateAddonPayload {
  name?: string;
  description?: string | null;
  is_required?: boolean;
  image_url?: string | null;
  price?: number;
  sort_order?: number;
  valid_from?: Date | string | null;
  valid_to?: Date | string | null;
  days_of_week?: string[];
  is_active?: boolean;
}

export interface AddonAvailability {
  id: number;
  addon_id: number;
  start_time: Date;
  end_time: Date;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateAddonAvailabilityPayload {
  addon_id: number;
  start_time: Date | string;
  end_time: Date | string;
  is_active?: boolean;
}

export interface UpdateAddonAvailabilityPayload {
  start_time?: Date | string;
  end_time?: Date | string;
  is_active?: boolean;
}

