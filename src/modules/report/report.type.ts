export type SalesSummaryQuery = {
  fromDate?: Date;
  toDate?: Date;
  businessUnitId?: number;
  userId?: number;
  consolidated?: boolean;
  search?: string;
};

export type ReportRow = {
  product_id: number;
  product_name: string;
  business_unit: string;
  sku: string;

  sales_price: number;

  gross_qty: number;
  gross_value: number;

  void_qty: number;
  void_value: number;

  net_qty: number;
  net_value: number;
};

export type SimpleEntity = {
  id: number;
  name: string;
};

export type POSAndBusinessUnitsResponse = {
  businessUnits: SimpleEntity[];
  posUsers: SimpleEntity[];
};