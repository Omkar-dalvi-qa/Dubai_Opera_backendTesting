export interface Terminal {
    id: string;
    sub_location_id: string;
    name: string;
    code: string | null;
    terminal_type: string | null;
    ip_address: string | null;
    mac_address: string | null;
    serial_number: string | null;
    status: string;
    last_sync_at: Date | null;
    api_key: string | null;
    configuration: any;
    is_active: boolean;
    is_deleted: boolean;
    created_by: string | null;
    created_at: Date;
    updated_by: string | null;
    updated_at: Date;
}

export interface TerminalDeviceInput {
    device_id: string;
    device_type_id: string;
    is_primary?: boolean;
    sort_order?: number;
    is_active?: boolean;
}

export interface TerminalDeviceUpdateInput {
    id?: string; // If provided, update existing terminal_device; if not, create new
    device_id: string;
    device_type_id: string;
    is_primary?: boolean;
    sort_order?: number;
    is_active?: boolean;
    _delete?: boolean; // Flag to mark terminal_device for deletion
}

export interface CreateTerminalPayload {
    sub_location_id: string;
    name: string;
    code?: string;
    terminal_type?: string;
    ip_address?: string;
    mac_address?: string;
    serial_number?: string;
    status?: string;
    api_key?: string;
    configuration?: any;
    is_active?: boolean;
    devices?: TerminalDeviceInput[];
}

export interface UpdateTerminalPayload {
    sub_location_id?: string;
    name?: string;
    code?: string;
    terminal_type?: string;
    ip_address?: string;
    mac_address?: string;
    serial_number?: string;
    status?: string;
    api_key?: string;
    configuration?: any;
    is_active?: boolean;
    devices?: TerminalDeviceUpdateInput[];
}

