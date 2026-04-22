export interface ImageSet {
  id: number;
  name: string;
  description: string | null;
  width: number;
  height: number;
  is_primary: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllImageSetsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean;
  is_primary?: boolean;
}

export interface ImageSetPayload {
  name: string;
  description?: string | null;
  width: number;
  height: number;
  is_primary?: boolean;
  is_active?: boolean;
}

export type UpdateImageSetPayload = Partial<ImageSetPayload>;

