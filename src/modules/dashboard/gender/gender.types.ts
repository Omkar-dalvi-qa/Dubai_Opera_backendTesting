export interface Gender {
  id: string;
  name: string;
  code: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllGendersParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
}

export interface GenderPayload {
  name: string;
  code?: string | null;
  is_active?: boolean;
}

export type UpdateGenderPayload = Partial<GenderPayload>;
