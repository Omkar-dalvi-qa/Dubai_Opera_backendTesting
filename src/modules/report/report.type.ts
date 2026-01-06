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
  transaction_date: string | undefined;
  transaction_time: string | undefined;
  visit_date: string | undefined;
  visit_time: string | undefined;

  customer_name: string;
  customer_email: string;
  product_name: string;
  sku: string;
  ticket_class: string;
  sold_price: number;
  quantity: number;
  gross_amount: number;
  tax_amount: number;
  net_price: number;
  mode_of_payment: string;
  source: string;
  cashier_name: string;
  payment_notes: string | null;
  transaction_status: string;
};