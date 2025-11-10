export interface Category {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllCategoriesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface CategoryPayload {
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export type UpdateCategoryPayload = Partial<CategoryPayload>;

