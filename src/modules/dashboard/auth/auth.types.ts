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
    role: {
      id: string;
      name: string;
    };
    organization: {
      id: string;
      name: string;
    };
    business_unit: {
      id: string;
      name: string;
    } | null;
    location: {
      id: string;
      name: string;
    } | null;
    sub_location: {
      id: string;
      name: string;
    } | null;
  };
}

