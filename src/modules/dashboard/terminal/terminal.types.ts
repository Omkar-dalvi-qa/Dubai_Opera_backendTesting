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
  created_at: Date;
  updated_at: Date;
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
}

export interface UpdateTerminalCommandPayload {
  command_type?: string;
  command_payload?: any;
  status?: string;
}

