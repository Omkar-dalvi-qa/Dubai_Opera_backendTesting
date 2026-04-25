export interface Category {
  id: number;
  product_type: 'SINGLE' | 'BUNDLE' | 'COURSE' | 'PRIVATE_SESSION' | 'EVENT' | 'CASH_CARD' | null;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllCategoriesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean | null;
  /** When set, returns only categories with this product_type (excludes null). */
  product_type?: 'SINGLE' | 'BUNDLE' | 'COURSE' | 'PRIVATE_SESSION' | 'EVENT' | 'CASH_CARD' | null;
}

export interface CreateCategoryPayload {
  product_type?: 'SINGLE' | 'BUNDLE' | 'COURSE' | 'PRIVATE_SESSION' | 'EVENT' | 'CASH_CARD' | null;
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface UpdateCategoryPayload {
  product_type?: 'SINGLE' | 'BUNDLE' | 'COURSE' | 'PRIVATE_SESSION' | 'EVENT' | 'CASH_CARD' | null;
  name?: string;
  description?: string | null;
  is_active?: boolean;
}
