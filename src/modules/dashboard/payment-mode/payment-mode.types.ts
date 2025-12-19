export interface PaymentMode {
  id: number;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllPaymentModesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean | null;
}

export interface CreatePaymentModePayload {
  name: string;
  code?: string | null;
  description?: string | null;
  is_active?: boolean;
}

export interface UpdatePaymentModePayload {
  name?: string;
  code?: string | null;
  description?: string | null;
  is_active?: boolean;
}

