export interface DeviceType {
    id: string;
    name: string;
    code: string;
    is_active: boolean;
    is_deleted: boolean;
    created_at: Date;
    updated_at: Date;
}

export interface CreateDeviceTypePayload {
    name: string;
    code: string;
    is_active?: boolean;
}

export interface UpdateDeviceTypePayload {
    name?: string;
    code?: string;
    is_active?: boolean;
}
