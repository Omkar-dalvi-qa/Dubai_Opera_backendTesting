export interface Currency {
  id: number;
  name: string;
  code: string;
  symbol: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllCurrenciesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean;
}

export interface CurrencyPayload {
  name: string;
  code: string;
  symbol: string;
  is_active?: boolean;
}

export type UpdateCurrencyPayload = Partial<CurrencyPayload>;

