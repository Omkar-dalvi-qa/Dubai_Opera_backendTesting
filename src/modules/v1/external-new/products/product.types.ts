import { product_type } from "@prisma/client";

export interface GetProductsQuery {
  page: string;
  limit: string;
  product_ids?: string;
  category_ids?: string;
  screen_ids?: string;
  start_date?: string;
  end_date?: string;
  product_type: product_type;

  locale?: string;
}
