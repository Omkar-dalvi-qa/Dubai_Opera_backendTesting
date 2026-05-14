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
    currency_id?: number | null;
    timezone_id?: number | null;
    country_id?: number | null;
    city_id?: number | null;
    date_format?: string | null;
    time_format?: string | null;
    tax_type_ids?: number[];
    address_line1?: string | null;
    is_active?: boolean;
    smtp_host?: string | null;
    smtp_port?: string | null;
    smtp_username?: string | null;
    smtp_password?: string | null;
    smtp_from_email?: string | null;
    smtp_from_name?: string | null;
    has_location?: boolean;
    has_sublocation?: boolean;
    /** Movie-type / cinema timeline scheduler */
    has_movie_scheduler?: boolean;
    /** Calendar-style scheduler (mutually exclusive with movie scheduler in API) */
    has_calender_scheduler?: boolean;
    integrations?: Array<{
        id?: number;
        title: string;
        settings?: Record<string, unknown> | null;
        is_active?: boolean;
    }>;
}

export interface responseGetSettings {
    id: number,
    name: string,
    code: string,
    registration_number: string,
    description: string,
    currency_id: number | null,
    timezone_id: number | null,
    is_active: boolean,
    logo_url: string,
    logo_url_light: string,
    logo_url_dark: string,
    phone_primary: string,
    email_primary: string,
    address_line1: string,
    city_id: number | null,
    country_id: number | null,
    created_at: string,
    updated_at: string,
    smtp_host: string,
    smtp_port: string,
    smtp_username: string,
    smtp_password: string,
    smtp_from_email: string,
    smtp_from_name: string,
}