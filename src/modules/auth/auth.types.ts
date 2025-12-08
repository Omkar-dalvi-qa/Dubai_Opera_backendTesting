export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    username: string;
    email: string | null;
    mobile: string | null;
    first_name: string | null;
    last_name: string | null;
    is_pos_user: boolean;
    role: {
      id: string;
      name: string;
    };
    organization: {
      id: string;
      name: string;
      logo_url: string | null;
    };
    properties: UserProperty[];
  };

  mode: string;
}

export interface UserProperty {
  id: string;
  name: string;
  label: string;
  user_type: 'business_unit' | 'location' | 'sub_location';
  country_id: string;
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
