import { Prisma } from '@prisma/client';
import type {
  DayOfWeek,
  VoucherType,
  VoucherValueType,
  BogoType,
  product_type,
} from '@prisma/client';

export function combineDateAndTime(
  dateStr: string,
  timeStr: string | null | undefined,
): Date {
  const t = timeStr && String(timeStr).trim() !== '' ? String(timeStr).trim() : '00:00:00';
  const normalized = t.length === 5 ? `${t}:00` : t;
  return new Date(`${dateStr}T${normalized}`);
}

/** Store clock times as DateTime using a fixed calendar date (DB has no TIME-only type). */
export function wallClockToDateTime(timeStr: string | null | undefined): Date | null {
  if (!timeStr || String(timeStr).trim() === '') {
    return null;
  }
  const t = String(timeStr).trim();
  const normalized = t.length === 5 ? `${t}:00` : t;
  return new Date(`1970-01-01T${normalized}`);
}

export function mapDate(iso: string): Date {
  return new Date(iso);
}

export function toDecimalOrNull(
  v: string | number | null | undefined,
): Prisma.Decimal | null {
  if (v === null || v === undefined || v === '') {
    return null;
  }
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  if (Number.isNaN(n)) {
    return null;
  }
  return new Prisma.Decimal(n);
}

export function toIntOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') {
    return null;
  }
  const n = typeof v === 'number' ? v : parseInt(String(v), 10);
  if (Number.isNaN(n)) {
    return null;
  }
  return n;
}

export function normalizeBlackoutDates(
  blackout_dates?: (string | null)[] | null,
): string[] {
  if (!blackout_dates?.length) {
    return [];
  }
  return blackout_dates
    .filter((d): d is string => typeof d === 'string' && d.length > 0)
    .map(d => (d.includes('T') ? (d.split('T')[0] as string) : d));
}

export type ApplicabilityRuleInput = {
  business_unit_id?: number | null;
  product_id?: number | null;
  ticket_type_id?: number | null;
  ticket_class_id?: number | null;
  price_card_id?: number | null;
  sale_channel_id?: number | null;
  sale_channel_type_id?: number | null;
};

export function mapApplicabilityRules(
  rules: ApplicabilityRuleInput[],
  organizationId: number,
) {
  return rules.map(r => ({
    organization_id: organizationId,
    business_unit_id: toIntOrNull(r.business_unit_id),
    sale_channel_id: toIntOrNull(r.sale_channel_id ?? r.sale_channel_type_id),
    product_id: toIntOrNull(r.product_id),
    ticket_type_id: toIntOrNull(r.ticket_type_id),
    ticket_class_id: toIntOrNull(r.ticket_class_id),
    price_card_id: toIntOrNull(r.price_card_id),
  }));
}

export type UsageLimitsInput = {
  max_redemptions?: number | null;
  max_transactions?: number | null;
  max_redemptions_per_day?: number | null;
  max_redemptions_per_week?: number | null;
  max_redemptions_per_month?: number | null;
  max_redemptions_per_year?: number | null;
  max_redemptions_per_user?: number | null;
  min_tickets_per_redemption?: number | null;
};

export function mapUsageLimitsToVoucherScalars(usage: UsageLimitsInput | undefined) {
  const u = usage ?? {};
  return {
    max_redemptions: toIntOrNull(u.max_redemptions),
    max_transactions: toIntOrNull(u.max_transactions),
    max_redemptions_per_user: toIntOrNull(u.max_redemptions_per_user),
    max_redemptions_per_day: toIntOrNull(u.max_redemptions_per_day),
    max_redemptions_per_week: toIntOrNull(u.max_redemptions_per_week),
    max_redemptions_per_month: toIntOrNull(u.max_redemptions_per_month),
    max_redemptions_per_year: toIntOrNull(u.max_redemptions_per_year),
    min_cart_items: toIntOrNull(u.min_tickets_per_redemption),
  };
}

export type SponsorInput = {
  name: string;
  logo_url?: string | null;
  contact_person?: string | null;
  contact_number?: string | null;
  contact_email?: string | null;
  type?: string | null;
  sponsor_contribution?: string | number | null;
  invoice_number?: string | null;
  remarks?: string | null;
  terms_conditions?: string | null;
};

export function mapSponsors(sponsors: SponsorInput[] | undefined) {
  if (!sponsors?.length) {
    return [];
  }
  return sponsors.map(s => ({
    name: s.name,
    logo_url: s.logo_url ?? null,
    contact_person: s.contact_person ?? null,
    contact_number: s.contact_number ?? null,
    contact_email: s.contact_email ?? null,
    type: s.type ?? null,
    sponsor_contribution: toDecimalOrNull(
      s.sponsor_contribution as string | number | null | undefined,
    ),
    invoice_number: s.invoice_number ?? null,
    remarks: s.remarks ?? null,
    terms_conditions: s.terms_conditions ?? null,
  }));
}

/** Map legacy dashboard `voucher_type` strings to Prisma `VoucherType`. */
export function normalizeVoucherType(raw: string | undefined | null): VoucherType {
  const v = String(raw || '').toUpperCase();
  if (v === 'BXGY') {
    return 'BXGY';
  }
  if (v === 'BANK_OFFER') {
    return 'BANK_OFFER';
  }
  return 'AMOUNT';
}

/**
 * API `value_type` for AMOUNT vouchers: FIXED_AMOUNT | PERCENTAGE.
 * Legacy payloads may send COMPLEMENTARY / BXGY here — coerce for DB.
 */
export function normalizeVoucherValueType(
  voucherType: VoucherType,
  raw: string | undefined | null,
): VoucherValueType | null {
  if (voucherType !== 'AMOUNT') {
    return null;
  }
  const v = String(raw || '').toUpperCase();
  if (v === 'PERCENTAGE') {
    return 'PERCENTAGE';
  }
  return 'FIXED_AMOUNT';
}

export function normalizeBogoType(raw: string | undefined | null): BogoType | null {
  const v = String(raw || '').toUpperCase();
  if (v === 'AMOUNT' || v === 'QUANTITY') {
    return v as BogoType;
  }
  return 'QUANTITY';
}

export function computeVoucherValueDecimal(params: {
  voucherType: VoucherType;
  valueType: VoucherValueType | null;
  value?: string | number | null;
  discount_amount?: string | number | null;
  percent?: string | number | null;
}): Prisma.Decimal | null {
  if (params.voucherType !== 'AMOUNT' || !params.valueType) {
    return null;
  }
  if (params.valueType === 'PERCENTAGE') {
    return toDecimalOrNull(params.value ?? params.percent);
  }
  return toDecimalOrNull(params.value ?? params.discount_amount);
}

export function parseValidDays(days: string[] | undefined | null): DayOfWeek[] {
  if (!days?.length) {
    return [];
  }
  const allowed: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  return days.filter((d): d is DayOfWeek => allowed.includes(d as DayOfWeek));
}

/** Voucher scope: SINGLE (rules) vs EVENT (multi-event pricing). */
export function normalizeVoucherProductType(
  raw: string | null | undefined,
): product_type {
  return String(raw ?? '').toUpperCase() === 'EVENT' ? 'EVENT' : 'SINGLE';
}
