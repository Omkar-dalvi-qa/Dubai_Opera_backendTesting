export interface UpdateSettingsPayload {
    name?: string | null;
    description?: string | null;
    logo_url?: string | null;
    logo_url_light?: string | null;
    logo_url_dark?: string | null;
    code?: string | null;
    registration_number?: string | null;
    phone_primary?: string | null;
    email_primary?: string | null;
    currency_id?: string | null;
    timezone_id?: string | null;
    country_id?: string | null;
    city_id?: string | null;
    address_line1?: string | null;
    is_active?: boolean;
    smtp_host?: string | null;
    smtp_port?: string | null;
    smtp_username?: string | null;
    smtp_password?: string | null;
    smtp_from_email?: string | null;
    smtp_from_name?: string | null;
}

export interface responseGetSettings {
    id: string,
    name: string,
    code: string,
    registration_number: string,
    description: string,
    currency_id: string,
    timezone_id: string,
    is_active: boolean,
    logo_url: string,
    logo_url_light: string,
    logo_url_dark: string,
    phone_primary: string,
    email_primary: string,
    address_line1: string,
    city_id: string,
    country_id: string,
    created_at: string,
    updated_at: string,
    smtp_host: string,
    smtp_port: string,
    smtp_username: string,
    smtp_password: string,
    smtp_from_email: string,
    smtp_from_name: string,
}