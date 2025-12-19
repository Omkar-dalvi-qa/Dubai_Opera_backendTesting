import { DayOfWeek } from './voucher-promotion.types';
import { Prisma } from '@prisma/client';

/**
 * Maps blackout dates from string array to Prisma format
 * @param blackoutDates Array of date strings (ISO format)
 * @returns Array of Date objects
 */
export function mapBlackoutDates(blackoutDates?: string[] | null): Date[] | undefined {
  if (!blackoutDates || blackoutDates.length === 0) {
    return undefined;
  }

  return blackoutDates.map(dateStr => {
    const d = new Date(dateStr);
    d.setHours(0, 0, 0, 0);
    return d;
  });
}

/**
 * Maps valid days from DayOfWeek array to Prisma format
 * @param validDays Array of day of week strings
 * @returns Array of DayOfWeek enums
 */
export function mapValidDays(validDays?: DayOfWeek[] | null): DayOfWeek[] | undefined {
  if (!validDays || validDays.length === 0) {
    return undefined;
  }

  return validDays;
}

/**
 * Combines date and time strings into a single ISO DateTime
 * @param dateString Date string in YYYY-MM-DD format
 * @param timeString Time string in HH:mm:ss format (optional)
 * @returns Date object with combined date and time
 */
export function combineDateAndTime(dateString: string, timeString?: string | null): Date {
  const date = new Date(dateString);

  if (timeString) {
    const parts = timeString.split(':').map(Number);
    const hours = parts[0] ?? 0;
    const minutes = parts[1] ?? 0;
    const seconds = parts[2] ?? 0;
    date.setHours(hours, minutes, seconds, 0);
  } else {
    // Default to start of day if no time provided
    date.setHours(0, 0, 0, 0);
  }

  return date;
}

/**
 * Maps time Date object to string format (HH:mm:ss)
 * @param timeDate Date object with time
 * @returns Time string in HH:mm:ss format, or null
 */
export function mapTimeToString(timeDate?: Date | null): string | null {
  if (!timeDate) {
    return null;
  }

  const hours = timeDate.getHours().toString().padStart(2, '0');
  const minutes = timeDate.getMinutes().toString().padStart(2, '0');
  const seconds = timeDate.getSeconds().toString().padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * Maps decimal/string amount to Prisma Decimal format
 * @param amount Amount as string or number
 * @returns Prisma Decimal or null
 */
export function mapAmount(amount?: string | number | null): Prisma.Decimal | null {
  if (amount === null || amount === undefined || amount === '') {
    return null;
  }

  return new Prisma.Decimal(amount);
}

/**
 * Maps decimal/string percentage to Prisma Decimal format
 * @param percent Percentage as string or number
 * @returns Prisma Decimal or null
 */
export function mapPercent(percent?: string | number | null): Prisma.Decimal | null {
  if (percent === null || percent === undefined || percent === '') {
    return null;
  }

  return new Prisma.Decimal(percent);
}

/**
 * Maps date string to Date object
 * @param dateString ISO date string
 * @returns Date object
 */
export function mapDate(dateString: string | Date): Date {
  if (dateString instanceof Date) {
    return dateString;
  }
  return new Date(dateString);
}

/**
 * Maps applicability rules to database format
 * @param applicabilityRules Array of applicability rules
 * @param organizationId Organization ID
 * @returns Array of applicability scope data for database insertion
 */
export function mapApplicabilityRules(
  applicabilityRules: Array<{
    business_unit_id?: number | null;
    product_id?: number | null;
    ticket_type_id?: number | null;
    ticket_class_id?: number | null;
    sale_channel_type_id?: number | null;
  }>,
  organizationId: number,
): Array<{
  organization_id: number;
  business_unit_id: number | null;
  sale_channel_type_id: number | null;
  product_id: number | null;
  ticket_type_id: number | null;
  ticket_class_id: number | null;
}> {
  return applicabilityRules.map(rule => ({
    organization_id: organizationId,
    business_unit_id: rule.business_unit_id || null,
    sale_channel_type_id: rule.sale_channel_type_id || null,
    product_id: rule.product_id || null,
    ticket_type_id: rule.ticket_type_id || null,
    ticket_class_id: rule.ticket_class_id || null,
  }));
}

/**
 * Maps usage limits to database format
 * @param usageLimits Usage limits object
 * @returns Usage limits data for database insertion
 */
export function mapUsageLimits(usageLimits: {
  max_redemptions?: number | null;
  max_redemptions_per_day?: number | null;
  max_redemptions_per_week?: number | null;
  max_redemptions_per_month?: number | null;
  max_redemptions_per_year?: number | null;
  max_redemptions_per_user?: number | null;
  min_amount_per_redemption?: number | null;
  min_tickets_per_redemption?: number | null;
  allow_partial_redemption?: boolean;
  combinable_with_offers?: boolean;
  combinable_with_bank_offers?: boolean;
}): {
  max_redemptions: number | null;
  max_redemptions_per_day: number | null;
  max_redemptions_per_week: number | null;
  max_redemptions_per_month: number | null;
  max_redemptions_per_year: number | null;
  max_redemptions_per_user: number | null;
  min_amount_per_redemption: Prisma.Decimal | null;
  min_tickets_per_redemption: number | null;
  allow_partial_redemption: boolean;
  combinable_with_offers: boolean;
  combinable_with_bank_offers: boolean;
} {
  // Helper function to convert 0 to null (treat 0 as unlimited/no limit)
  const normalizeLimit = (value: number | null | undefined): number | null => {
    if (value === null || value === undefined || value === 0) {
      return null; // null/undefined/0 means unlimited/no limit
    }
    return value;
  };

  // Helper function to normalize minimum values (0 means no minimum)
  const normalizeMinValue = (value: number | null | undefined): number | null => {
    if (value === null || value === undefined || value === 0) {
      return null; // null/undefined/0 means no minimum requirement
    }
    return value;
  };

  return {
    max_redemptions: normalizeLimit(usageLimits.max_redemptions),
    max_redemptions_per_day: normalizeLimit(usageLimits.max_redemptions_per_day),
    max_redemptions_per_week: normalizeLimit(usageLimits.max_redemptions_per_week),
    max_redemptions_per_month: normalizeLimit(usageLimits.max_redemptions_per_month),
    max_redemptions_per_year: normalizeLimit(usageLimits.max_redemptions_per_year),
    max_redemptions_per_user: normalizeLimit(usageLimits.max_redemptions_per_user),
    min_amount_per_redemption:
      usageLimits.min_amount_per_redemption && usageLimits.min_amount_per_redemption !== 0
        ? mapAmount(usageLimits.min_amount_per_redemption)
        : null,
    min_tickets_per_redemption: normalizeMinValue(usageLimits.min_tickets_per_redemption),
    allow_partial_redemption: usageLimits.allow_partial_redemption ?? false,
    combinable_with_offers: usageLimits.combinable_with_offers ?? false,
    combinable_with_bank_offers: usageLimits.combinable_with_bank_offers ?? false,
  };
}

/**
 * Maps value settings to database format for voucher_value_settings table
 * @param payload Voucher promotion payload
 * @returns Value settings data for database insertion
 */
export function mapValueSettings(payload: {
  value_type: 'FIXED_AMOUNT' | 'PERCENTAGE' | 'COMPLEMENTARY' | 'BXGY';
  discount_amount?: string | number | null;
  min_transaction_amount?: string | number | null;
  percent?: string | number | null;
  max_discount_amount?: string | number | null;
  ticket_quantity?: number | null;
  max_free_tickets_txn?: number | null;
  ticket_type_id?: number | null;
  ticket_class_id?: number | null;
  applies_to?: 'LOWEST_PRICED' | 'HIGHEST_PRICED' | 'SPECIFIC_TYPE' | null;
  buy_quantity?: number | null;
  get_quantity?: number | null;
  max_free_tickets?: number | null;
  bogo_type?: 'SAME_TYPE' | 'SAME_CLASS' | 'ANY' | 'SPECIFIC' | null;
  bogo_ticket_type_id?: number | null;
  bogo_ticket_class_id?: number | null;
  custom_discount_percent?: number | null;
}): {
  value_type: 'FIXED_AMOUNT' | 'PERCENTAGE' | 'COMPLEMENTARY' | 'BXGY';
  discount_amount: Prisma.Decimal | null;
  min_transaction_amount: Prisma.Decimal | null;
  percent: Prisma.Decimal | null;
  max_discount_amount: Prisma.Decimal | null;
  ticket_quantity: number | null;
  max_free_tickets_txn: number | null;
  free_ticket_type_id: number | null;
  free_ticket_class_id: number | null;
  applies_to: 'LOWEST_PRICED' | 'HIGHEST_PRICED' | 'SPECIFIC_TYPE' | null;
  buy_quantity: number | null;
  get_quantity: number | null;
  max_free_tickets: number | null;
  bogo_type: 'SAME_TYPE' | 'SAME_CLASS' | 'ANY' | 'SPECIFIC' | null;
  custom_discount_percent: number | null;
} {
  return {
    value_type: payload.value_type,
    discount_amount: mapAmount(payload.discount_amount),
    min_transaction_amount: mapAmount(payload.min_transaction_amount),
    percent: mapPercent(payload.percent),
    max_discount_amount: mapAmount(payload.max_discount_amount),
    ticket_quantity: payload.ticket_quantity || null,
    max_free_tickets_txn: payload.max_free_tickets_txn || null,
    free_ticket_type_id: payload.ticket_type_id || null,
    free_ticket_class_id: payload.ticket_class_id || null,
    applies_to: payload.applies_to || null,
    buy_quantity: payload.buy_quantity || null,
    get_quantity: payload.get_quantity || null,
    max_free_tickets: payload.max_free_tickets || null,
    bogo_type: payload.bogo_type || null,
    custom_discount_percent: payload.custom_discount_percent || null,
  };
}

/**
 * Maps sponsors to database format
 * @param sponsors Array of sponsor objects
 * @returns Array of sponsor data for database insertion
 */
export function mapSponsors(
  sponsors?: Array<{
    name: string;
    logo_url?: string | null;
    contact_person?: string | null;
    contact_number?: string | null;
    contact_email?: string | null;
    type?: string | null;
    sponsor_contribution?: string | null;
    invoice_number?: string | null;
    remarks?: string | null;
    terms_conditions?: string | null;
  }> | null,
): Array<{
  name: string;
  logo_url: string | null;
  contact_person: string | null;
  contact_number: string | null;
  contact_email: string | null;
  type: string | null;
  sponsor_contribution: Prisma.Decimal | null;
  invoice_number: string | null;
  remarks: string | null;
  terms_conditions: string | null;
}> {
  if (!sponsors || sponsors.length === 0) {
    return [];
  }

  return sponsors.map(sponsor => ({
    name: sponsor.name,
    logo_url: sponsor.logo_url || null,
    contact_person: sponsor.contact_person || null,
    contact_number: sponsor.contact_number || null,
    contact_email: sponsor.contact_email || null,
    type: sponsor.type || null,
    sponsor_contribution: mapAmount(sponsor.sponsor_contribution),
    invoice_number: sponsor.invoice_number || null,
    remarks: sponsor.remarks || null,
    terms_conditions: sponsor.terms_conditions || null,
  }));
}
