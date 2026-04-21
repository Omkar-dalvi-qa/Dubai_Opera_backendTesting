import type { LoginResponse } from '@/modules/v1/auth/auth.types';

export type EmaarPassLang = 'en' | 'ar' | 'fr' | 'de' | 'ru' | 'tr' | 'zh-hans';

export interface EmaarPassOAuthConfig {
  domain: string;
  clientId: string;
  clientSecret: string;
}

export interface EmaarPassAuthorizeUrlQuery {
  redirect_uri: string;
  state?: string;
  lang?: EmaarPassLang;
}

export interface EmaarPassTokenExchangeBody {
  code: string;
  redirect_uri: string;
  state?: string;
  terminal_code?: string;
}

export interface EmaarPassRefreshBody {
  refresh_token: string;
}

export interface EmaarPassProfileBody {
  access_token: string;
}

export interface EmaarPassIdTokenClaims {
  sub: string;
  email?: string | null;
  phone_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  aud?: string;
  exp?: number;
  iat?: number;
}

export interface EmaarPassTokenEndpointResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
}

export interface EmaarPassExchangeAndLoginResponse {
  token: LoginResponse['token'];
  user: LoginResponse['user'];
  mode: LoginResponse['mode'];
  emaar: {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    id_token?: string;
  };
}
