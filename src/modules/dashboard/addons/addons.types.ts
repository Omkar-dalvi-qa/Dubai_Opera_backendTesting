export type AddonType = 'CHECKBOX' | 'RADIO' | 'DROPDOWN' | 'TEXT' | 'QUANTITY';

export interface Addon {
  id: number;
  name: string;
  description: string | null;
  type: AddonType;
  is_required: boolean;
  image_url: string | null;
  price: number;
  sort_order: number;
}

export interface GetAllAddonsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  type?: AddonType | null;
}

export interface CreateAddonPayload {
  name: string;
  description?: string | null;
  type: AddonType;
  is_required?: boolean;
  image_url?: string | null;
  price?: number;
  sort_order?: number;
  is_active?: boolean;
}

export interface UpdateAddonPayload {
  name?: string;
  description?: string | null;
  type?: AddonType;
  is_required?: boolean;
  image_url?: string | null;
  price?: number;
  sort_order?: number;
  is_active?: boolean;
}

