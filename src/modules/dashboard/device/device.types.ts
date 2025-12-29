export interface Device {
  id: number;
  organization_id: number;
  device_category: string;
  device_type: string;
  connection_type: string;
  manufacturer: string;
  model: string;
  name: string;
  description: string | null;
  is_portable: boolean;
  specifications: any;
  is_active: boolean;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateDevicePayload {
  organization_id: number;
  device_category: string;
  device_type: string;
  connection_type: string;
  manufacturer: string;
  model: string;
  name: string;
  description?: string;
  is_portable?: boolean;
  specifications?: any;
  is_active?: boolean;
}

export interface UpdateDevicePayload {
  device_category?: string;
  device_type?: string;
  connection_type?: string;
  manufacturer?: string;
  model?: string;
  name?: string;
  description?: string;
  is_portable?: boolean;
  specifications?: any;
  is_active?: boolean;
}

