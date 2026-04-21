export interface GetAllAccessRulesParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  is_all?: boolean;
  is_limited?: boolean;
  filters?: Record<string, unknown>;
}

export interface CreateAccessRulePayload {
  ruleType: 'FIXED_DATE' | 'DATE_RANGE' | 'RELATIVE_DAYS' | 'TIME_RANGE' | 'USAGE_LIMIT';
  validFrom?: string;
  validTo?: string;
  validDaysFromIssue?: number; // For RELATIVE_DAYS rule type
  time_slot_range_id?: number;
  maxDailyUses?: number;
  maxTotalUses?: number;
  maxHourlyUses?: number;
  priority?: number;
  isBlockingRule?: boolean;
  isStackable?: boolean;
  is_active?: boolean;
  product_ids?: number[]; // Array of product IDs to associate with this rule
  fixed_date?: string; // For FIXED_DATE rule type
}

export interface UpdateAccessRulePayload {
  ruleType?: 'FIXED_DATE' | 'DATE_RANGE' | 'RELATIVE_DAYS' | 'TIME_RANGE' | 'USAGE_LIMIT';
  validFrom?: string;
  validTo?: string;
  validDaysFromIssue?: number;
  time_slot_range_id?: number;
  maxDailyUses?: number;
  maxTotalUses?: number;
  maxHourlyUses?: number;
  priority?: number;
  isBlockingRule?: boolean;
  isStackable?: boolean;
  is_active?: boolean;
  product_ids?: number[];
  fixed_date?: string;
}

