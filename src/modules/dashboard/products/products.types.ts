export type ProductType = 'SINGLE' | 'BUNDLE';
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type PriceChannel = 'POS' | 'KIOSK' | 'WEB' | 'APP';
export type WeekDay = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
export type AccessRuleType =
  | 'FIXED_DATE'
  | 'DATE_RANGE'
  | 'RELATIVE_DAYS'
  | 'TIME_RANGE'
  | 'USAGE_LIMIT';
// export type PricingRuleType = 'DATE_RANGE' | 'TIME_RANGE' | 'DAY_OF_WEEK' | 'ALWAYS';
export type PricingRuleType = 'DATE_RANGE' | 'TIME_RANGE' | 'DAYS' | 'ALWAYS';
export type PriceAdjustmentType = 'FIXED' | 'PERCENT';

export interface Product {
  id: number;
  product_type: ProductType;
  sku: string;
  name: string;
  description: string | null;
  short_description: string | null;
  base_price_card_id: string;
  is_tax_inclusive: boolean;
  status: ProductStatus;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllProductsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  product_type?: ProductType | null;
  status?: ProductStatus | null;
}

export interface BundleItem {
  product_id?: number;
  quantity?: number;
  isMandatory?: boolean;
  discountType?: 'NONE' | 'PERCENT' | 'FIXED';
  discountValue?: number;
}

export interface ProductPrice {
  channel: PriceChannel;
  price_card_id: string;
}

export interface DistributionChannel {
  business_unit_id: string;
  location_id: string;
  sub_location_id: string;
}

export interface AccessRule {
  rule_type: AccessRuleType;
  priority?: number;
  is_blocking_rule?: boolean;
  is_stackable_rule?: boolean;
  valid_from?: string;
  valid_to?: string;
  valid_days_from_issue?: number;
  // start_time?: string;
  // end_time?: string;
  time_slot_range_id?: number;
  max_daily_usage?: number;
  max_hourly_usage?: number;
  max_total_usage?: number;
  date_overrides?: {
    date: string;
    max_daily_uses_override?: number;
    is_blocked?: boolean;
  }[];
}

export interface PricingRule {
  rule_type: PricingRuleType;
  // adjustment_type: PriceAdjustmentType;
  // adjustment_value: number;
  price_card_id: string;
  priority?: number;
  is_stackable_rule?: boolean;
  days_of_week?: WeekDay[];
  valid_from?: string;
  valid_to?: string;
  // start_time?: string;
  // end_time?: string;
  time_slot_range_id?: number;
  channel?: PriceChannel;
  dates?: string[];
}

export interface ProductCapacity {
  // price_card_id: string;
  ticket_class_id: string;
  capacity: number;
  is_active?: boolean;
}



export interface CreateProductPayload {
  name: string;
  description?: string | null;
  shortDescription?: string | null;
  sku: string;
  base_price_card_id?: string;
  is_tax_inclusive?: boolean;
  product_type: ProductType;
  status: ProductStatus;
  images?: string[];
  addons?: number[];
  attributes?: number[];
  bundle_items?: BundleItem[];
  product_prices?: ProductPrice[];
  distribution_channel?: DistributionChannel[];
  access_rules?: AccessRule[];
  pricing_rule?: PricingRule[];
  product_capacity?: ProductCapacity[];
  product_time_slots?: number[];
  business_unit_id?: string;
  location_id?: string;
  sub_location_id?: string;
}

export interface UpdateProductPayload {
  name?: string;
  description?: string | null;
  shortDescription?: string | null;
  sku?: string;
  base_price_card_id?: string;
  is_tax_inclusive?: boolean;
  product_type?: ProductType;
  status?: ProductStatus;
  images?: string[];
  addons?: number[];
  attributes?: number[];
  bundle_items?: BundleItem[];
  product_prices?: ProductPrice[];
  distribution_channel?: DistributionChannel[];
  access_rules?: AccessRule[];
  pricing_rule?: PricingRule[];
  product_capacity?: ProductCapacity[];
  business_unit_id?: string;
  location_id?: string;
  sub_location_id?: string;
  product_time_slots?: number[];
}

export interface GetAllTimeSlotRangesParams {
  business_unit_id?: string;
  location_id?: string;
  sub_location_id?: string;
}
