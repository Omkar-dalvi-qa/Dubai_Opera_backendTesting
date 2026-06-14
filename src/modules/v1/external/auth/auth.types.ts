export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: {
    id: number;
    username: string;
    email: string | null;
    mobile: string | null;
    first_name: string | null;
    last_name: string | null;
    is_pos_user: boolean;
    is_super_admin: boolean;
    role: {
      id: number;
      name: string;
    };
    organization: {
      id: number;
      name: string;
      logo_url: string | null;
      has_fnb?: boolean;
      has_event?: boolean;
      has_course?: boolean;
      has_cashcard?: boolean;
    };
    properties: UserProperty[];
  };

  mode: string;
}

export interface UserProperty {
  id: number;
  name: string;
  label: string;
  user_type: 'business_unit' | 'location' | 'sub_location';
  country_id: number;
}

export interface ForgotPasswordPayload {
  email_or_username: string;
}

export interface ForgotPasswordResponse {
  message: string;
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
}

export interface ResetPasswordResponse {
  message: string;
}
