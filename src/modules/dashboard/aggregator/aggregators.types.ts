export interface Aggregator {
  id: string;
  name: string;
  code: string | null;
  commission_type: string | null;
  commission_definition: Record<string, unknown> | null;
  api_credentials: Record<string, unknown> | null;
  integration_details: Record<string, unknown> | null;
  support_email: string | null;
  support_phone: string | null;
  active: boolean;
  is_deleted: boolean;
  rate_override_allowed: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllAggregatorsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface AggregatorPayload {
  name: string;
  code?: string | null;
  commission_type?: string | null;
  commission_definition?: Record<string, unknown> | null;
  api_credentials?: Record<string, unknown> | null;
  integration_details?: Record<string, unknown> | null;
  support_email?: string | null;
  support_phone?: string | null;
  rate_override_allowed?: boolean;
  active?: boolean;
}

export type UpdateAggregatorPayload = Partial<AggregatorPayload>;

