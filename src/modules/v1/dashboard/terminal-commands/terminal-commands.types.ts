export interface TerminalCommand {
  id: number;
  terminal_id: number;
  command_type: string;
  command_payload: Record<string, unknown> | null;
  status: string;
  logged_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTerminalCommandPayload {
  terminal_id: number;
  command_type: string;
  command_payload?: Record<string, unknown> | null;
  status?: string;
}

export interface UpdateTerminalCommandPayload {
  command_type?: string;
  command_payload?: Record<string, unknown> | null;
  status?: string;
}
