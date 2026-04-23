export interface BusinessUnit {
  id: number;
  organization_id: number;
  name: string;
  code: string | null;
  description: string | null;
  address_line1: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  phone_primary: string | null;
  has_course: boolean;
  has_cashcard: boolean;
  has_event: boolean;
  is_paylater_allowed: boolean;
  paymentlink_expire_in_hours: number;
  allow_product_grouping: boolean;
  interval?: number;
  opening_hours?: Date | string | null;
  closing_hours?: Date | string | null;
  is_franchise: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface BusinessUnitInstructorRoleInput {
  id?: number;
  name: string;
  description?: string | null;
  is_active?: boolean;
}

export interface CreateBusinessUnitPayload {
  name: string;
  code?: string | null;
  description?: string | null;
  address_line1?: string | null;
  city_id?: number | null;
  country_id?: number | null;
  timezone_id?: number | null;
  phone_primary?: string | null;
  phone_country_code?: string | null;
  has_course?: boolean;
  has_cashcard?: boolean;
  has_event?: boolean;
  is_paylater_allowed?: boolean;
  paymentlink_expire_in_hours?: number;
  allow_product_grouping?: boolean;
  interval?: number;
  opening_hours?: string | null;
  closing_hours?: string | null;
  is_franchise?: boolean;
  is_active?: boolean;
  roles: number[];
  tax_type_id?: number[];

  logo_url?: string | null;
  registration_number?: string | null;
  email_primary?: string | null;

  capacity_type?: 'FIXED' | 'FLEXIBLE';
  cumulative_capacity?: number;

  classes?: {
    ticket_class_id: number;
    sort_order?: number;
    fixed_capacity?: number;
    is_active: boolean;
  }[];

  instructor_roles?: BusinessUnitInstructorRoleInput[];
}

export interface UpdateBusinessUnitPayload {
  name?: string;
  code?: string | null;
  description?: string | null;
  address_line1?: string | null;
  city_id?: number | null;
  country_id?: number | null;
  timezone_id?: number | null;
  phone_primary?: string | null;
  phone_country_code?: string | null;
  has_course?: boolean;
  has_cashcard?: boolean;
  has_event?: boolean;
  is_paylater_allowed?: boolean;
  paymentlink_expire_in_hours?: number;
  allow_product_grouping?: boolean;
  interval?: number;
  opening_hours?: string | null;
  closing_hours?: string | null;
  is_franchise?: boolean;
  is_active?: boolean;
  roles: number[];
  tax_type_id?: number[];
  logo_url?: string | null;
  registration_number?: string | null;
  email_primary?: string | null;

  capacity_type?: 'FIXED' | 'FLEXIBLE';
  cumulative_capacity?: number;

  classes?: {
    ticket_class_id?: number;
    sort_order?: number;
    fixed_capacity?: number;
    is_active?: boolean;
  }[];

  instructor_roles?: BusinessUnitInstructorRoleInput[];
}
