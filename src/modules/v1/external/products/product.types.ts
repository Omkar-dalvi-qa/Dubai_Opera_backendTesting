export interface GetProductsQuery {
  page: string;
  limit: string;
  product_ids?: string;
  category?: string;
  series?: string;
  season?: string;
  screen?: string;
  start_date?: string;
  end_date?: string;
  type?: 'past';
  product_type?: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
  locale?: string;
}
