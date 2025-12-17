export interface SaleChannel {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSaleChannelPayload {
  name: string;
  code: string;
  is_active?: boolean;
}

export interface UpdateSaleChannelPayload {
  name?: string;
  code?: string;
  is_active?: boolean;
}
