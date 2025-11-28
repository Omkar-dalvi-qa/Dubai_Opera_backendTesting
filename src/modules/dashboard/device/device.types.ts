export interface Device {
    id: string;
    name: string | null;
    code: string;
    device_type_id: string;
    vendor: string | null;
    model_number: string | null;
    supports_print: boolean;
    supports_scan: boolean;
    paper_width_mm: number | null;
    dpi: number | null;
    color_supported: boolean | null;
    scan_mode: string | null;
    max_scan_dpi: number | null;
    scan_color: boolean | null;
    config: any;
    is_active: boolean;
    is_deleted: boolean;
    created_at: Date;
    updated_at: Date;
}

export interface CreateDevicePayload {
    name?: string;
    code: string;
    device_type_id: string;
    vendor?: string;
    model_number?: string;
    supports_print?: boolean;
    supports_scan?: boolean;
    paper_width_mm?: number;
    dpi?: number;
    color_supported?: boolean;
    scan_mode?: string;
    max_scan_dpi?: number;
    scan_color?: boolean;
    config?: any;
    is_active?: boolean;
}

export interface UpdateDevicePayload {
    name?: string;
    code?: string;
    device_type_id?: string;
    vendor?: string;
    model_number?: string;
    supports_print?: boolean;
    supports_scan?: boolean;
    paper_width_mm?: number;
    dpi?: number;
    color_supported?: boolean;
    scan_mode?: string;
    max_scan_dpi?: number;
    scan_color?: boolean;
    config?: any;
    is_active?: boolean;
}
