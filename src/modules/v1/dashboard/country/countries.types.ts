export interface Country {
  id: number;
  name: string;
  code: string;
  iso_code: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCountryPayload {
  name: string;
  code: string;
  iso_code?: string | null;
  is_active?: boolean;
  denominations: {
    value: number;
    is_active?: boolean;
  }[];
  currency_id?: number | null;
}

export interface UpdateCountryPayload {
  name?: string;
  code?: string;
  iso_code?: string | null;
  is_active?: boolean;
  denominations?: {
    value: number;
    is_active?: boolean;
  }[];
  currency_id?: number | null;
}
