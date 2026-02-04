export interface Language {
  id: number;
  name: string;
  code: string;
  is_translated: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllLanguagesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean;
  is_translated?: boolean;
}

export interface LanguagePayload {
  name: string;
  code: string;
  is_translated?: boolean;
  is_active?: boolean;
}

export type UpdateLanguagePayload = Partial<LanguagePayload>;

export interface UpdateTranslationPayload {
  language_id: number;
  key: string;
  value: string;
}

export interface BulkTranslationPayload {
  key: string;
  translations: Array<{
    language_id: number;
    value: string;
  }>;
}

