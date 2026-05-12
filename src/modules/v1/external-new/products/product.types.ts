export interface GetProductsQuery {
  page: string;
  limit: string;
  product_ids?: string;
  category_slug?: string;
  series_slug?: string;
  season_slug?: string;
  screen_slug?: string;
  start_date?: string;
  end_date?: string;
  product_type: 'EVENT' | 'COURSE' | 'PRODUCT' | 'CASH_CARD';
  locale?: string;
}
