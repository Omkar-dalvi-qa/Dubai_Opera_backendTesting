import { AppError } from '@/middleware/errorHandler';

export interface RedeemBookingsPayload {
  barcode: string;
}

export interface RedeemAddonPayload {
  barcode: string;
  addon_id: number;
  quantity: number;
}

export interface AddonRedeemResponse {
  type: 'addon';
  is_redeemed: boolean;
  redeemed_at: Date | null;
  details: Record<string, unknown>;
}

export interface TicketRedeemResponse {
  type: 'ticket';
  is_redeemed: boolean;
  redeemed_at: Date | null;
  details: Record<string, unknown>;
}

export class ScannerAddonRedeemError extends AppError {
  public readonly addonData: AddonRedeemResponse;

  constructor(message: string, addonData: AddonRedeemResponse, statusCode = 400) {
    super(message, statusCode);
    this.addonData = addonData;
  }
}

export class ScannerTicketRedeemError extends AppError {
  public readonly ticketData: TicketRedeemResponse;

  constructor(message: string, ticketData: TicketRedeemResponse, statusCode = 400) {
    super(message, statusCode);
    this.ticketData = ticketData;
  }
}