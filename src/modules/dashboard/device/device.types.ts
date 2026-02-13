import { DeviceCategory, DeviceType, DeviceConnectionType } from '@prisma/client';

export { DeviceCategory, DeviceType, DeviceConnectionType };

export interface Device {
  id: number;
  organization_id: number;
  device_category: DeviceCategory;
  device_type: DeviceType;
  connection_type: DeviceConnectionType;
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
  device_category: DeviceCategory;
  device_type: DeviceType;
  connection_type: DeviceConnectionType;
  manufacturer: string;
  model: string;
  name: string;
  description?: string;
  is_portable?: boolean;
  specifications?: any;
  is_active?: boolean;
}

export interface UpdateDevicePayload {
  device_category?: DeviceCategory;
  device_type?: DeviceType;
  connection_type?: DeviceConnectionType;
  manufacturer?: string;
  model?: string;
  name?: string;
  description?: string;
  is_portable?: boolean;
  specifications?: any;
  is_active?: boolean;
}

