export interface Organization {
  id: number;
  name: string;
  code: string | null;
  base_currency: string | null;
  timezone_id: number | null;
  address_line1: string | null;
  phone_primary: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface GetAllOrganizationsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
}

export interface OrganizationPayload {
  name: string;
  code?: string | null;
  registration_number?: string | null;
  description?: string | null;
  logo_url?: string | null;
  base_currency?: string | null;
  timezone_id?: number | null;
  address_line1?: string | null;
  phone_primary?: string | null;
  email_primary?: string | null;
  is_active?: boolean;
  has_movie_scheduler?: boolean;
  has_calender_scheduler?: boolean;
  has_location?: boolean;
  has_sublocation?: boolean;
  /** When true, dashboard users may call `/fnb/*` for this organization. */
  has_fnb?: boolean;
  /** Organization-level events product / scheduling. */
  has_event?: boolean;
  /** Organization-level courses product / scheduling. */
  has_course?: boolean;
  /** Organization-level cash card features. */
  has_cashcard?: boolean;
}

export type UpdateOrganizationPayload = Partial<OrganizationPayload>;

/** Response for GET /organizations/scheduler-mode */
export interface OrganizationSchedulerMode {
  has_movie_scheduler: boolean;
  has_calender_scheduler: boolean;
  /** Cinema timeline UI — only when movie mode is on and calendar mode is off. */
  use_timeline_scheduler: boolean;
  /** Calendar-style scheduler UI — takes precedence over movie timeline when true. */
  use_calendar_view: boolean;
}
