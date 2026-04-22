/**
 * Loyalty Module Type Definitions
 */

export interface CreateTierPayload {
  name: string;
  min_points: number;
  max_points?: number | null;
  earn_multiplier?: number;
  redemption_cap?: number | null;
  perks_json?: Record<string, unknown> | null;
  is_active?: boolean;
}

export interface UpdateTierPayload {
  name?: string;
  min_points?: number;
  max_points?: number | null;
  earn_multiplier?: number;
  redemption_cap?: number | null;
  perks_json?: Record<string, unknown> | null;
  is_active?: boolean;
}

export interface CreateEarnRulePayload {
  name: string;
  min_spend_amount?: number;
  spend_per_point: number;
  base_points: number;
  is_first_time_only?: boolean;
  tier_id?: number | null;
  valid_from?: Date | string | null; // Rule is valid from this date (for promotions like New Year)
  valid_until?: Date | string | null; // Rule is valid until this date
  expiry_days?: number | null; // Points expire after X days from when earned
  is_active?: boolean;
}

export interface UpdateEarnRulePayload {
  name?: string;
  min_spend_amount?: number;
  spend_per_point?: number;
  base_points?: number;
  is_first_time_only?: boolean;
  tier_id?: number | null;
  valid_from?: Date | string | null; // Rule is valid from this date (for promotions like New Year)
  valid_until?: Date | string | null; // Rule is valid until this date
  expiry_days?: number | null; // Points expire after X days from when earned
  is_active?: boolean;
}

export interface CreateRedemptionRulePayload {
  name: string;
  tier_id?: number | null; // Each tier can have its own point value
  point_value_in_inr: number;
  min_redeem_points?: number | null;
  max_redeem_points?: number | null;
  daily_cap_points?: number | null;
  weekly_cap_points?: number | null;
  monthly_cap_points?: number | null;
  yearly_cap_points?: number | null;
  is_active?: boolean;
}

export interface UpdateRedemptionRulePayload {
  name?: string;
  tier_id?: number | null; // Each tier can have its own point value
  point_value_in_inr?: number;
  min_redeem_points?: number | null;
  max_redeem_points?: number | null;
  daily_cap_points?: number | null;
  weekly_cap_points?: number | null;
  monthly_cap_points?: number | null;
  yearly_cap_points?: number | null;
  is_active?: boolean;
}

export interface AdjustPointsPayload {
  points: number;
  reason: string;
  type: 'ADJUST_ADD' | 'ADJUST_DEDUCT';
}

export interface MembersQuery {
  page?: number;
  limit?: number;
  search?: string;
  tier_id?: number;
  min_points?: number;
  max_points?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PointLedgerQuery {
  page?: number;
  limit?: number;
  type?: 'EARN' | 'REDEEM' | 'ADJUST_ADD' | 'ADJUST_DEDUCT' | 'EXPIRED';
  start_date?: string;
  end_date?: string;
}
