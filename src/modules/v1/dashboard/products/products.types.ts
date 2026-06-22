export type ProductType =
  | 'SINGLE'
  | 'BUNDLE'
  | 'COURSE'
  | 'PRIVATE_SESSION'
  | 'EVENT'
  | 'CASH_CARD';
export type ProductStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'PRIVATE'
  | 'OPEN_TO_SALE'
  | 'SALE_OPENING_SOON'
  | 'OPEN_TO_REGISTER';
export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'ALL';
export type Format = 'ONLINE' | 'IN_PERSON';
export type CourseType = 'FIXED' | 'FLEXIBLE';
export type PricingType = 'PER_MINUTE' | 'PER_HOUR' | 'FIXED';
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
  enable_courier: boolean;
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

export interface ProductAddonScheduleStockItem {
  schedule_id: number;
  stock: number;
  is_active?: boolean;
  /** Units already sold/reserved on this schedule (excludes expired/cancelled reservations). */
  sold_quantity?: number;
  /** Remaining sellable units: max(0, stock - sold_quantity) when active. */
  available_quantity?: number;
}

export interface ProductAddonScheduleStockEntry {
  addon_id: number;
  schedule_stocks: ProductAddonScheduleStockItem[];
}

export interface EventAddonSortEntry {
  addon_id: number;
  sort_order: number;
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

export interface CashCardConfigPayload {
  id?: number;
  cash_card_id?: number | null;
  validity_days?: number | null;
  terms_and_conditions?: string | null;
  max_cards_per_transaction?: number | null;
}
export interface CreateProductPayload {
  name: string;
  description?: string | null;
  shortDescription?: string | null;
  base_price_card_id?: number | null;
  is_tax_inclusive?: boolean;
  enable_courier?: boolean;
  product_type: ProductType;
  status: ProductStatus;
  /** Plaintext; only allowed when status is DRAFT. Stored as a bcrypt hash (one-way). */
  draft_password?: string | null;
  images?: ProductImage[];
  category_id?: number;
  addons?: number[];
  addon_schedule_stocks?: ProductAddonScheduleStockEntry[];
  event_addon_sorts?: EventAddonSortEntry[];
  attributes?: number[];
  bundle_items?: BundleItem[];
  product_prices?: ProductPrice[];
  distribution_channel?: DistributionChannel[];
  // access_rules?: AccessRule[];
  // product_capacity?: ProductCapacity[];
  product_time_slots?: number[];
  instructors?: number[];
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
  course_type?: CourseType;
  total_days?: number;
  days_of_week?: string[];
  // Course modules (only when product_type is COURSE)
  course_modules?: CourseModulePayload[];
  // Course sessions (only when product_type is COURSE)
  course_sessions?: CourseSession[];
  course_pricing?: CoursePricing[];
  private_sessions?: boolean;
  // Private session configs (when private_sessions is true)
  private_session_configs?: PrivateSessionConfig[];
  is_grouping?: boolean;
  event_series_id?: number | null;
  event_organisers?: EventOrganiserPayload[];
  event_presenters?: EventPresenterPayload[];
  event_default_duration?: number | null;
  event_season_id?: number | null;
  forecast_capacity?: number | null;
  breakeven_capacity?: number | null;
  forecast_amount?: number | null;
  breakeven_amount?: number | null;
  /** Default venue screen for this event product (optional). */
  screen_id?: number | null;
  /** Default screen layout for new event schedules (optional). */
  default_layout_id?: number | null;
  event_configs?: EventConfigPayload[];
  event_terms_and_conditions?: string | null;
  event_dress_code_description?: string | null;
  event_dress_code_image_url?: string | null;
  event_timeline_heading?: string | null;
  event_timeline_subheading?: string | null;
  event_timeline_programme?: string | null;
  event_cast_and_crew_description?: string | null;
  event_thumbnail_url?: string | null;
  event_media_url?: string | null;
  event_tags?: string | null;
  event_seo_title?: string | null;
  event_seo_description?: string | null;
  event_seo_keywords?: string[];
  event_seo_image_url?: string | null;
  event_seo_image_alt_text?: string | null;
  event_cast_and_crew?: EventCastAndCrewPayload[];
  event_timeline?: EventTimelinePayload[];
  event_gallery?: EventGalleryPayload[];
  product_translations?: ProductTranslationPayload[];
  cash_card_config?: CashCardConfigPayload | null;
  isCopyMode?: boolean;
}

export interface UpdateProductPayload {
  name?: string;
  description?: string | null;
  shortDescription?: string | null;
  // sku cannot be updated - it's auto-generated and immutable
  // slug cannot be updated - it's set at creation and immutable
  base_price_card_id?: number | null;
  is_tax_inclusive?: boolean;
  enable_courier?: boolean;
  product_type?: ProductType;
  status?: ProductStatus;
  /** Plaintext or null to clear; only when status is DRAFT. Omitted = leave unchanged. */
  draft_password?: string | null;
  images?: ProductImage[];
  category_id?: number;
  addons?: number[];
  addon_schedule_stocks?: ProductAddonScheduleStockEntry[];
  event_addon_sorts?: EventAddonSortEntry[];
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
  instructors?: number[];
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
  course_type?: CourseType;
  total_days?: number;
  days_of_week?: string[];
  // Course modules (only when product_type is COURSE)
  course_modules?: (CourseModulePayload & { id?: number })[];
  // Course bifurcations (only when product_type is COURSE)
  course_sessions?: (CourseSession & { id?: number })[];
  course_pricing?: (CoursePricing & { id?: number })[];
  private_sessions?: boolean;
  private_session_configs?: (PrivateSessionConfig & { id?: number })[];
  is_grouping?: boolean;
  event_series_id?: number | null;
  event_organisers?: EventOrganiserPayload[];
  event_presenters?: EventPresenterPayload[];
  event_default_duration?: number | null;
  event_season_id?: number | null;
  forecast_capacity?: number | null;
  breakeven_capacity?: number | null;
  forecast_amount?: number | null;
  breakeven_amount?: number | null;
  /** Default venue screen for this event product (optional). */
  screen_id?: number | null;
  /** Default screen layout for new event schedules (optional). */
  default_layout_id?: number | null;
  event_configs?: (EventConfigPayload & { id?: number })[];
  event_terms_and_conditions?: string | null;
  event_dress_code_description?: string | null;
  event_dress_code_image_url?: string | null;
  event_timeline_heading?: string | null;
  event_timeline_subheading?: string | null;
  event_timeline_programme?: string | null;
  event_cast_and_crew_description?: string | null;
  event_thumbnail_url?: string | null;
  event_media_url?: string | null;
  event_tags?: string | null;
  event_seo_title?: string | null;
  event_seo_description?: string | null;
  event_seo_keywords?: string[];
  event_seo_image_url?: string | null;
  event_seo_image_alt_text?: string | null;
  event_cast_and_crew?: EventCastAndCrewPayload[];
  event_timeline?: EventTimelinePayload[];
  event_gallery?: EventGalleryPayload[];
  product_translations?: ProductTranslationPayload[];
  cash_card_config?: CashCardConfigPayload | null;
  isCopyMode?: boolean;
}

export interface CourseModulePayload {
  title: string;
  description?: string | null;
  content?: string | null;
  module_number: number;
  learning_objectives?: string[];
  resources?: string[];
  sort_order?: number | null;
  is_active?: boolean;
}

export interface CoursePricing {
  id?: number;
  days_per_week?: number | null;
  session_count?: number | null;
  pricing_type?: 'WEEKLY' | 'SESSION_BASED' | null;
  price_card_id: number;
}

export interface CourseSession {
  id?: number;
  time_slots?: number;
  attributes?: number;
  instructors?: number;
  use_dates?: boolean;
  dates?: string[];
  days_of_week?: string[];
  excluded_dates?: string[];
}

export interface PrivateSessionConfig {
  id?: number;
  product_id?: number; // linked_product_id in the DB
  price_card_id: number;
  pricing_type: PricingType;
  min_duration?: number | null; // hours (PER_HOUR), minutes (PER_MINUTE/FIXED)
  max_duration?: number | null;
  min_enrollment: number;
  max_enrollment: number;
  is_active?: boolean;
  instructor_id?: number | null;
  attribute_id?: number | null;
  min_duration_unit?: 'HOURS' | 'MINUTES' | null;
}

export interface ScheduleSaleChannelOverridePayload {
  sale_channel_id: number;
  distributor_ids?: number[];
}

export interface EventConfigPayload {
  id?: number;
  schedule_id?: number | null;
  name?: string | null;
  description?: string | null;
  start_datetime?: Date | string | null;
  end_datetime?: Date | string | null;
  det_performance_code?: string | null;
  det_datetime_verification_status?: boolean;
  price_card_id?: number;
  screen_id?: number | null;
  layout_id?: number | null;
  is_seat_booking_enabled?: boolean;
  registration_start_date?: Date | string | null;
  registration_end_date?: Date | string | null;
  pos_sales_cutoff_datetime?: Date | string | null;
  is_active?: boolean;
  /** When present, replaces `schedule_sale_channel_override` rows for this occurrence's schedule. */
  schedule_sale_channel_overrides?: ScheduleSaleChannelOverridePayload[] | null;
}

export interface EventCastAndCrewPayload {
  id?: number;
  cast_and_crew_id: number;
  stage_name?: string | null;
  sort_order?: number;
  is_active?: boolean;
}

export interface EventOrganiserPayload {
  id?: number;
  organiser_id: number;
}

export interface EventPresenterPayload {
  id?: number;
  presenter_id: number;
}

export interface EventTimelinePayload {
  id?: number;
  title: string;
  description?: string | null;
  duration?: number;
  sort_order?: number;
  is_active?: boolean;
}

export interface EventGalleryPayload {
  id?: number;
  image_url: string;
  sort_order?: number;
  is_active?: boolean;
}

/** Payload row for `product_translation` (non-English `languages` with `is_translated`). */
export interface ProductTranslationPayload {
  id?: number;
  language_id: number;
  name?: string | null;
  description?: string | null;
  short_description?: string | null;
  event_terms_and_conditions?: string | null;
  event_dress_code_description?: string | null;
  event_timeline_heading?: string | null;
  event_timeline_subheading?: string | null;
  event_timeline_programme?: string | null;
  event_cast_and_crew_description?: string | null;
  event_thumbnail_url?: string | null;
  event_media_url?: string | null;
  event_seo_title?: string | null;
  event_seo_description?: string | null;
  event_seo_keywords?: string[];
  event_seo_image_url?: string | null;
  event_seo_image_alt_text?: string | null;
}

export interface GetAllTimeSlotRangesParams {
  business_unit_id?: number;
  location_id?: number | null;
  sub_location_id?: number | null;
}

/** Event product ids linked to a voucher (event_pricing + applicability). */
export interface VoucherEventProductIdsResponse {
  voucher_id: number;
  /** Alias for Applicability1 auto-select. */
  product_ids: number[];
  voucher_event_product_ids: number[];
}

/** Response shape for DET performance sync endpoints (product + schedule). */
export interface DetPerformanceSyncResponse {
  performance_code: string;
  /** Raw payload returned by DET `GET /performances/{code}/map`. */
  det_api_response: Record<string, unknown>;
  event_id: number;
  product_id: number;
  schedule_id?: number;
  grouped_ticket_prices_by_tag?: Record<string, unknown[]>;
  synced_at: string;
}

export interface ProductDetPriceMapperResponse {
  product_id: number;
  /** Present when `voucher_id` query param is supplied on GET price-mapper. */
  voucher_event_product_ids?: number[];
  // combined_performance_json: Record<string, unknown>;
  class_list: {
    ticket_class_id: number | null;
    ticket_class_name: string;
    class_label?: string | null;
    data: {
      name: string;
      display_det_section_code?: string | null;
      price: number;
      code: string;
      date: string;
      is_active?: boolean;
      det_pricing?: boolean;
      pricing_tag?: 'REGULAR' | 'DISCOUNTED' | 'COMPLIMENTRY';
      price_card_id: number | null;
      price_card_class_id: number | null;
      schedules: number[];
      channels: number[];
      vouchers: number[];
      /**
       * Distributors selected per sale_channel_id for this row.
       * Only THIRD_PARTY channels are expected to carry non-empty arrays.
       * Persisted to `event_pricing_sale_channel.distributor_ids`.
       */
      channel_distributors?: Record<string, number[]>;
    }[];
  }[];
}
