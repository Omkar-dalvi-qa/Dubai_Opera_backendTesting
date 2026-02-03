export interface Attribute {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface AttributeWithValues {
  id: number;
  value: string;
  sort_order: number;
}

export interface GetAllAttributesParams {
  page: number;
  limit: number;
  search: string;
  is_all?: boolean;
  sort: string;
  is_limited?: boolean;
  is_active?: boolean;
}

export interface CreateAttributePayload {
  name: string;
  slug?: string;
  is_active?: boolean;
  values?: AttributeWithValues[];
}

export interface UpdateAttributePayload {
  name?: string;
  slug?: string;
  is_active?: boolean;
  values?: AttributeWithValues[];
}
