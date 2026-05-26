export type BlockedTypeRecord = {
  id: number;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};

export type GetAllBlockedTypesParams = {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean | null;
};

export type CreateBlockedTypePayload = {
  name: string;
  code?: string | null;
  description?: string | null;
  is_active?: boolean;
};

export type UpdateBlockedTypePayload = {
  name?: string;
  code?: string | null;
  description?: string | null;
  is_active?: boolean;
};
