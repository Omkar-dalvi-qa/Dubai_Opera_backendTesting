export interface LatestAppVersionResponse {
  app_id: number;
  app_name: string;
  platform: 'ANDROID' | 'WINDOWS';
  version_id: number;
  version_name: string;
  version_code: number;
  build_number: number | null;
  min_sdk: number | null;
  target_sdk: number | null;
  file_url: string;
  file_size_mb: number;
  release_type: 'INTERNAL' | 'BETA' | 'STAGING' | 'PRODUCTION';
  release_notes: string | null;
  is_force_update: boolean;
  is_active: boolean;
  uploaded_at: Date;
}

