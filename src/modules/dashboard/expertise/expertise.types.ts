export interface Expertise {
  id: string;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateExpertisePayload {
  name: string;
  description?: string;
  is_active?: boolean;
}

export interface UpdateExpertisePayload {
  name?: string;
  description?: string;
  is_active?: boolean;
}

