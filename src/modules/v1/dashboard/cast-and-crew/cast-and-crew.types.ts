export type CastAndCrewType =
  | 'SPONSORS'
  | 'ORGANIZERS'
  | 'PARTNERS'
  | 'CAST'
  | 'CREW';

export interface CreateCastAndCrewPayload {
  name: string;
  description?: string | null;
  image_url?: string | null;
  type: CastAndCrewType;
  is_active?: boolean;
}

export interface UpdateCastAndCrewPayload {
  name?: string;
  description?: string | null;
  image_url?: string | null;
  type?: CastAndCrewType;
  is_active?: boolean;
}
