export interface CashCard {
  id: number;
  card_number: string;
  pin_code?: string;
  card_type: string;
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
  holder_name?: string;
  holder_email?: string;
  holder_phone?: string;
  holder_age?: number;
  balance: number;
  total_recharged: number;
  total_spent: number;
  status: string;
  issued_at: Date;
  issued_by?: number;
  expires_at?: Date;
  last_used_at?: Date;
  last_recharged_at?: Date;
  card_serial?: string;
  rfid_tag?: string;
  barcode?: string;
  auto_recharge: boolean;
  auto_recharge_amount?: number;
  auto_recharge_threshold?: number;
  notes?: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCashCardPayload {
  card_type?: string;
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
  holder_name?: string;
  holder_email?: string;
  holder_phone?: string;
  holder_age?: number;
  initial_balance?: number; // Deprecated: use product_ids instead
  product_ids?: number[]; // Product IDs to calculate initial balance from price cards
  card_serial?: string;
  rfid_tag?: string;
  barcode?: string;
  expires_at?: Date;
  notes?: string;
  transaction_id: number;
  reservation_id: number | null;
}

export interface UpdateCashCardPayload {
  holder_name?: string;
  holder_email?: string;
  holder_phone?: string;
  holder_age?: number;
  status?: string;
  expires_at?: Date;
  rfid_tag?: string;
  card_serial?: string;
  barcode?: string;
  auto_recharge?: boolean;
  auto_recharge_amount?: number;
  auto_recharge_threshold?: number;
  notes?: string;
  is_active?: boolean;
}

export interface RechargeCardPayload {
  card_id?: number;
  card_number?: string;
  card_serial?: string;
  rfid_tag?: string;
  barcode?: string;
  product_ids: number[]; // Product IDs to calculate recharge amount from price cards
  payment_method?: string;
  payment_reference?: string;
  payment_mode_id?: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  description?: string;
  notes?: string;
}

export interface VerifyCardPinPayload {
  card_id: number;
  pin_code: string;
  reservation_id: number;
}

export interface RemoveGiftCardPayload {
  reservation_id: number;
  card_id: number;
}

export interface SwipeCardPayload {
  card_number?: string;
  card_serial?: string;
  rfid_tag?: string;
  barcode?: string;
  vending_machine_id: number;
  machine_config_id?: number; // Optional: if not provided and multiple configs exist, will return configs for selection
  auto_extend?: boolean;
}

export interface VendingMachine {
  id: number;
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
  name: string;
  code: string;
  description?: string;
  machine_type: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  status: string;
  installation_date?: Date;
  last_maintenance?: Date;
  next_maintenance?: Date;
  notes?: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateVendingMachinePayload {
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
  name: string;
  code: string;
  description?: string;
  machine_type: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  status?: string;
  installation_date?: Date;
  notes?: string;
}

export interface UpdateVendingMachinePayload {
  name?: string;
  code?: string;
  description?: string;
  machine_type?: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  status?: string;
  installation_date?: Date;
  last_maintenance?: Date;
  next_maintenance?: Date;
  notes?: string;
  is_active?: boolean;
}

export type PricingType = 'PER_MINUTE' | 'TOTAL_PRICE';

export interface VendingMachineConfig {
  id: number;
  vending_machine_id: number;
  time_limit_minutes: number;
  pricing_type: PricingType;
  price_per_minute?: number;
  total_price?: number;
  min_card_balance?: number;
  is_active: boolean;
  valid_from: Date;
  valid_until?: Date;
}

export interface CreateVendingMachineConfigPayload {
  vending_machine_id: number;
  time_limit_minutes: number;
  pricing_type: PricingType;
  price_per_minute?: number;
  total_price?: number;
  min_card_balance?: number;
  valid_from?: Date;
  valid_until?: Date;
}

export interface UpdateVendingMachineConfigPayload {
  time_limit_minutes?: number;
  pricing_type?: PricingType;
  price_per_minute?: number;
  total_price?: number;
  min_card_balance?: number;
  is_active?: boolean;
  valid_from?: Date;
  valid_until?: Date;
}

export interface PlaySession {
  id: number;
  cash_card_id: number;
  vending_machine_id: number;
  swipe_time: Date;
  start_time?: Date;
  end_time?: Date;
  expected_end_time?: Date;
  actual_play_duration?: number;
  allocated_time: number;
  status: string;
  is_time_expired: boolean;
  auto_extend: boolean;
  amount_deducted?: number;
  amount_refunded?: number;
  balance_before: number;
  balance_after?: number;
  session_notes?: string;
}

export interface EndPlaySessionPayload {
  play_session_id: number;
  refund_unused_time?: boolean;
  notes?: string;
}

export interface CashCardTransaction {
  id: number;
  cash_card_id: number;
  transaction_type: string;
  status: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  vending_machine_id?: number;
  play_session_id?: number;
  payment_method?: string;
  payment_reference?: string;
  description?: string;
  transaction_date: Date;
}
