export interface Addon {
  id: number;
  name: string;
  description: string | null;
  product_type: 'SINGLE' | 'EVENT';
  is_required: boolean;
  quantity_equals_ticket_count: boolean;
  default_stock_quantity: number;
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
  is_active?: boolean;
  is_required?: boolean;
  product_type?: 'SINGLE' | 'EVENT';
  created_at_min?: string;
  created_at_max?: string;
  addon_type?: 'FNB' | 'MERCHANDISE' | 'NO_CATEGORY';
}

export interface CreateAddonPayload {
  name: string;
  description?: string | null;
  product_type?: 'SINGLE' | 'EVENT';
  addon_type?: 'FNB' | 'MERCHANDISE';
  is_required?: boolean;
  quantity_equals_ticket_count?: boolean;
  default_stock_quantity?: number;
  image_url?: string | null;
  price?: number;
  sort_order?: number;
  valid_from?: Date | string | null;
  valid_to?: Date | string | null;
  days_of_week?: string[];
  is_active?: boolean;
  availability: AddonAvailability[];
}

interface AddonAvailability {
  start_time: Date | string;
  end_time: Date | string;
  is_active?: boolean;
}

export interface UpdateAddonPayload {
  name?: string;
  description?: string | null;
  product_type?: 'SINGLE' | 'EVENT';
  addon_type?: 'MERCHANDISE' | 'FNB';
  is_required?: boolean;
  quantity_equals_ticket_count?: boolean;
  default_stock_quantity?: number;
  image_url?: string | null;
  price?: number;
  sort_order?: number;
  valid_from?: Date | string | null;
  valid_to?: Date | string | null;
  days_of_week?: string[];
  is_active?: boolean;
  availability?: AddonAvailability[];
}
