import type { SalesChannelSettings } from '../sales-channel_old/sale-channels.types';

export interface DistributorIntegration {
  business_unit_id: string;
  product_ids: number[];
  sales_channel_ids: string[];
  api_key: string;
  api_secret: string;
  is_active?: boolean;
  start_date?: string | null;
  end_date?: string | null;
  settings?: SalesChannelSettings;
}

export interface DistributorPayload {
  name: string;
  location?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  is_active?: boolean;
  notes?: string;
  integrations: DistributorIntegration[];
}

