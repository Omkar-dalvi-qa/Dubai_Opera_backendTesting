export type ContentType = 'EVENT_TERMS_CONDITIONS' | 'EVENT_DRESS_CODE';

export interface ContentTemplate {
  id: number;
  name: string;
  content_body: string;
  /** Set for `EVENT_DRESS_CODE` (illustration / reference image). */
  image_url: string | null;
  content_type: ContentType;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllContentTemplatesParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean | null;
  content_type?: ContentType | null;
}

export interface CreateContentTemplatePayload {
  name: string;
  content_body: string;
  content_type: ContentType;
  /** Required when `content_type` is `EVENT_DRESS_CODE`. */
  image_url?: string | null;
  is_active?: boolean;
}

export interface UpdateContentTemplatePayload {
  name?: string;
  content_body?: string;
  content_type?: ContentType;
  image_url?: string | null;
  is_active?: boolean;
}
