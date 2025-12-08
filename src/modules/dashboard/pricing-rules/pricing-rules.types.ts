export interface GetAllPricingRulesParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  is_all?: boolean;
  is_limited?: boolean;
  filters?: Record<string, unknown>;
}

export interface CreatePricingRulePayload {
  name?: string;
  description?: string;
  ruleType: 'DATE_RANGE' | 'FIXED_DATE' | 'TIME_RANGE' | 'DAYS' | 'ALWAYS';
  price_card_id?: string;
  business_unit_id?: string;
  validFrom?: string;
  validTo?: string;
  time_slot_range_id?: number;
  sale_channel_id?: string;
  priority?: number;
  isStackable?: boolean;
  isBlocking?: boolean;
  product_ids?: number[]; // Array of product IDs to associate with this rule
  fixed_date?: string; // For FIXED_DATE rule type
  days_of_week?: string[]; // For DAYS rule type (e.g., ['MON', 'TUE'])
}

export interface UpdatePricingRulePayload {
  name?: string;
  description?: string;
  ruleType?: 'DATE_RANGE' | 'FIXED_DATE' | 'TIME_RANGE' | 'DAYS' | 'ALWAYS';
  price_card_id?: string;
  business_unit_id?: string;
  validFrom?: string;
  validTo?: string;
  time_slot_range_id?: number;
  sale_channel_id?: string;
  priority?: number;
  isStackable?: boolean;
  isBlocking?: boolean;
  product_ids?: number[]; // Array of product IDs to associate with this rule
  fixed_date?: string;
  days_of_week?: string[];
}
