import type { SalesChannelSettings } from '../sale-channel/sale-channel.types';

// export interface DistributorIntegration {
//   business_unit_id: number;
//   product_ids: number[];
//   sales_channel_ids: number[];
//   api_key: string;
//   api_secret?: string; // auto-generated JWT, returned by API for copy
//   refresh_token?: boolean; // if true on update, regenerate token for this integration only
//   is_active?: boolean;
//   start_date?: string | null;
//   end_date?: string | null;
//   settings?: SalesChannelSettings;
// }

export interface DistributorPayload {
  name: string;
  location?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  contact_phone_country_code?: string;
  is_active?: boolean;
  notes?: string;
  det_seller_code?: string | null;
  refresh_token?: boolean;
  // integrations: DistributorIntegration[];
  business_unit_ids: number[];
  product_ids?: number[];
  // api_key: string;
  api_secret?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  settings?: SalesChannelSettings;
}
