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

export type SimpleEntity = {
  id: number;
  name: string;
};

export type POSAndBusinessUnitsResponse = {
  businessUnits: SimpleEntity[];
  posUsers: SimpleEntity[];
};

export type TransactionReportRow = {
  transaction_id: number;
  transaction_date?: string;
  transaction_time: string;

  visit_date?: string;
  visit_time?: string;

  customer_name: string;
  customer_email: string;

  product_name: string;
  sku: string;
  ticket_class: string;
  addons: string;

  business_unit: string;
  location?: string;
  sub_location?: string;

  sold_price: number;
  quantity: number;

  discount_name?: string,
  discount_type?: string,
  discount_amount?: number,

  gross_amount: number;
  tax_amount: number;
  addon_amount?: number;
  net_price: number;

  mode_of_payment: string;
  source: string;
  terminal_name: string;
  cashier_name: string;

  payment_notes?: string; 
  transaction_status?: string | "UNKNOWN";
}
