export type SalesSummaryQuery = {
  businessUnitId?: number;
  userId?: number;
  consolidated?: string;
  search?: string;
  limit?: number;
  is_all?: string;
  page?: number;
  sort?: string;
  created_at_min?: string;
  created_at_max?: string;
};

export type SalesSummaryRow = {
  product_id: number;
  product_name: string;
  business_unit: string;
  ticket_class?: string;
  sku: string;

  sales_price: number;

  gross_qty: number;
  gross_value: number;

  void_qty: number;
  void_value: number;

  net_qty: number;
  net_value: number;
};
