export interface TaxType {
  id: number;
  name: string;
  code: string | null;
  description: string | null;
  value: string;
  type: string;
  is_active: boolean;
  is_deleted: boolean;
  created_by: string | null;
  created_at: Date;
  updated_by: string | null;
  updated_at: Date;
}

export interface GetAllTaxTypesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean;
}

export interface TaxTypePayload {
  name: string;
  code?: string | null;
  description?: string | null;
  value: string | number;
  type: string;
  is_active?: boolean;
}

export type UpdateTaxTypePayload = Partial<TaxTypePayload>;

