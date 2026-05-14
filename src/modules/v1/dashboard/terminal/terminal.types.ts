export interface Terminal {
  id: number;
  business_unit_id: number | null;
  location_id: number | null;
  sub_location_id: number | null;
  user_id: number | null;
  name: string;
  code: string | null;
  terminal_type: string;
  ip_address: string | null;
  mac_address: string | null;
  is_active: boolean;
  is_deleted: boolean;
  device_os: string;
  product_types: string[];
  created_at: Date;
  updated_at: Date;
}

export interface TerminalDevicePayload {
  id?: number;
  device_id?: number | null;
  device_code?: string;
  serial_number?: string;
  ip_address?: string;
  mac_address?: string;
  firmware_version?: string;
  driver_version?: string;
  status?: any; // DeviceStatus
  installation_date?: Date | string | null;
  purchase_date?: Date | string | null;
  warranty_expiry?: Date | string | null;
  device_os?: string;
  sdk?: any;
}

export interface CreateTerminalPayload {
  business_unit_id: number;
  location_id?: number | null;
  sub_location_id?: number | null;
  user_id?: number;
  name: string;
  code?: string;
  terminal_type: string;
  ip_address?: string;
  mac_address?: string;
  is_active?: boolean;
  status?: string;
  product_types?: string[];
  terminal_devices?: TerminalDevicePayload[];
}

export interface UpdateTerminalPayload {
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
  user_id?: number;
  name?: string;
  code?: string;
  terminal_type?: string;
  ip_address?: string;
  mac_address?: string;
  is_active?: boolean;
  status?: string;
  device_os?: string;
  product_types?: string[];
  terminal_devices?: TerminalDevicePayload[];
}

export interface CreateTerminalDevicePayload {
  terminal_id: number;
  device_id: number;
  device_code: string;
  serial_number?: string;
  ip_address?: string;
  mac_address?: string;
  firmware_version?: string;
  driver_version?: string;
  status?: any;
  installation_date?: Date;
  purchase_date?: Date;
  warranty_expiry?: Date;
}

export interface UpdateTerminalDevicePayload {
  device_id?: number;
  device_code?: string;
  serial_number?: string;
  ip_address?: string;
  mac_address?: string;
  firmware_version?: string;
  driver_version?: string;
  status?: any;
  installation_date?: Date;
  purchase_date?: Date;
  warranty_expiry?: Date;
}

export interface TerminalCommand {
  id: number;
  terminal_id: number;
  command_type: string;
  command_payload: any;
  status: string;
  logged_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTerminalCommandPayload {
  terminal_id: number;
  command_type: string;
  command_payload?: any;
  status?: string;
  logged_at?: Date;
}

export interface UpdateTerminalCommandPayload {
  command_type?: string;
  command_payload?: any;
  status?: string;
}
