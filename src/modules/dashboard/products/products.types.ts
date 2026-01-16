export type ProductType = 'SINGLE' | 'BUNDLE' | 'COURSE';
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'ALL';
export type Format = 'ONLINE' | 'IN_PERSON';
// export type PriceChannel = 'POS' | 'KIOSK' | 'WEB' | 'APP';
export type WeekDay = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
export type AccessRuleType =
  | 'FIXED_DATE'
  | 'DATE_RANGE'
  | 'RELATIVE_DAYS'
  | 'TIME_RANGE'
  | 'USAGE_LIMIT';
export type PriceAdjustmentType = 'FIXED' | 'PERCENT';

export interface Product {
  id: number;
  product_type: ProductType;
  sku: string;
  name: string;
  description: string | null;
  short_description: string | null;
  base_price_card_id: number | null;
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
  business_unit_id?: number | null;
}

export interface BundleItem {
  product_id?: number;
  quantity?: number;
}

export interface ProductPrice {
  sale_channel_id: number;
  price_card_id: number;
  is_active: boolean;
}

export interface ProductImage {
  imageUrl: string;
  imageSetId?: number;
  isPrimary?: boolean;
  sortOrder?: number;
}

export interface DistributionChannel {
  business_unit_id: number;
  location_id: number | null;
  sub_location_id: number | null;
}

// export interface AccessRule {
//   rule_type: AccessRuleType;
//   priority?: number;
//   is_blocking_rule?: boolean;
//   is_stackable_rule?: boolean;
//   valid_from?: string;
//   valid_to?: string;
//   valid_days_from_issue?: number;
//   time_slot_range_id?: number;
//   max_daily_usage?: number;
//   max_hourly_usage?: number;
//   max_total_usage?: number;
//   date_overrides?: {
//     date: string;
//     max_daily_uses_override?: number;
//     is_blocked?: boolean;
//   }[];
// }

// export interface ProductCapacity {
//   ticket_class_id: string;
//   capacity: number;
//   is_active?: boolean;
// }

export interface CreateProductPayload {
  name: string;
  description?: string | null;
  shortDescription?: string | null;
  base_price_card_id?: number | null;
  is_tax_inclusive?: boolean;
  product_type: ProductType;
  status: ProductStatus;
  images?: ProductImage[];
  category_id?: number;
  addons?: number[];
  attributes?: number[];
  bundle_items?: BundleItem[];
  product_prices?: ProductPrice[];
  distribution_channel?: DistributionChannel[];
  // access_rules?: AccessRule[];
  // product_capacity?: ProductCapacity[];
  product_time_slots?: number[];
  business_unit_id?: number | null;
  location_id?: number | null;
  sub_location_id?: number | null;
  // COURSE-specific fields (only when product_type is COURSE)
  thumbnail_url?: string | null;
  min_age?: number | null;
  max_age?: number | null;
  skill_level?: SkillLevel;
  prerequisites?: string[];
  format?: Format;
  learning_objectives?: string[];
  materials_included?: string[];
  materials_required?: string[];
  is_featured?: boolean;
  accessibility_notes?: string | null;
  // Course session fields (only when product_type is COURSE)
  is_virtual?: boolean;
  meeting_link?: string | null;
  meeting_platform?: string | null;
  max_capacity?: number | null;
  instructor_notes?: string | null;
  participant_notes?: string | null;
  start_date?: Date | string;
  end_date?: Date | string;
  registration_start?: Date | string | null;
  registration_end?: Date | string | null;
  duration_minutes?: number;
  total_days?: number;
  // Course modules (only when product_type is COURSE)
  course_modules?: CourseModulePayload[];
  isCopyMode?: boolean;
}

export interface UpdateProductPayload {
  name?: string;
  description?: string | null;
  shortDescription?: string | null;
  // sku cannot be updated - it's auto-generated and immutable
  base_price_card_id?: number | null;
  is_tax_inclusive?: boolean;
  product_type?: ProductType;
  status?: ProductStatus;
  images?: ProductImage[];
  category_id?: number;
  addons?: number[];
  attributes?: number[];
  bundle_items?: BundleItem[];
  product_prices?: ProductPrice[];
  distribution_channel?: DistributionChannel[];
  // access_rules?: AccessRule[];
  // product_capacity?: ProductCapacity[];
  business_unit_id?: number | null;
  location_id?: number | null;
  sub_location_id?: number | null;
  product_time_slots?: number[];
  // COURSE-specific fields (only when product_type is COURSE)
  thumbnail_url?: string | null;
  min_age?: number | null;
  max_age?: number | null;
  skill_level?: SkillLevel;
  prerequisites?: string[];
  format?: Format;
  learning_objectives?: string[];
  materials_included?: string[];
  materials_required?: string[];
  is_featured?: boolean;
  accessibility_notes?: string | null;
  // Course session fields (only when product_type is COURSE)
  is_virtual?: boolean;
  meeting_link?: string | null;
  meeting_platform?: string | null;
  max_capacity?: number | null;
  instructor_notes?: string | null;
  participant_notes?: string | null;
  start_date?: Date | string;
  end_date?: Date | string;
  registration_start?: Date | string | null;
  registration_end?: Date | string | null;
  duration_minutes?: number;
  total_days?: number;
  // Course modules (only when product_type is COURSE)
  course_modules?: (CourseModulePayload & { id?: number })[];
  isCopyMode?: boolean;
}

export interface CourseModulePayload {
  title: string;
  description?: string | null;
  content?: string | null;
  module_number: number;
  duration_minutes?: number | null;
  learning_objectives?: string[];
  resources?: string[];
  sort_order?: number | null;
  is_active?: boolean;
}

export interface GetAllTimeSlotRangesParams {
  business_unit_id?: number;
  location_id?: number | null;
  sub_location_id?: number | null;
}
