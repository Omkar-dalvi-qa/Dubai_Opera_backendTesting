export interface App {
  id: number;
  name: string;
  description: string | null;
  platform: 'ANDROID' | 'WINDOWS';
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
  versions?: AppVersion[];
}

export interface AppVersion {
  id: number;
  app_id: number;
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
  is_deleted: boolean;
  uploaded_at: Date;
}

export interface CreateAppVersionPayloadWithoutAppId {
  version_name: string;
  version_code: number;
  build_number?: number;
  min_sdk?: number;
  target_sdk?: number;
  file_url: string;
  file_size_mb: number;
  release_type: 'INTERNAL' | 'BETA' | 'STAGING' | 'PRODUCTION';
  release_notes?: string;
  is_force_update?: boolean;
  is_active?: boolean;
}

export interface CreateAppPayload {
  name: string;
  description?: string;
  platform: 'ANDROID' | 'WINDOWS';
  is_active?: boolean;
  versions?: CreateAppVersionPayloadWithoutAppId[];
}

export interface UpdateAppPayload {
  name?: string;
  description?: string;
  platform?: 'ANDROID' | 'WINDOWS';
  is_active?: boolean;
  versions?: (CreateAppVersionPayloadWithoutAppId & { id?: number })[];
}

export interface CreateAppVersionPayload {
  app_id: number;
  version_name: string;
  version_code: number;
  build_number?: number;
  min_sdk?: number;
  target_sdk?: number;
  file_url: string;
  file_size_mb: number;
  release_type: 'INTERNAL' | 'BETA' | 'STAGING' | 'PRODUCTION';
  release_notes?: string;
  is_force_update?: boolean;
  is_active?: boolean;
}

export interface UpdateAppVersionPayload {
  version_name?: string;
  version_code?: number;
  build_number?: number;
  min_sdk?: number;
  target_sdk?: number;
  file_url?: string;
  file_size_mb?: number;
  release_type?: 'INTERNAL' | 'BETA' | 'STAGING' | 'PRODUCTION';
  release_notes?: string;
  is_force_update?: boolean;
  is_active?: boolean;
}

