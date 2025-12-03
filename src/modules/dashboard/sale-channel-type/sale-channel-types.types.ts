export interface SaleChannelType {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSaleChannelTypePayload {
  name: string;
  code: string;
  is_active?: boolean;
}

export interface UpdateSaleChannelTypePayload {
  name?: string;
  code?: string;
  is_active?: boolean;
}

