import { prisma } from "@/config/prisma";
import { product_type } from "@prisma/client";

export async function resolveTranslationLanguageId(
    locale: string | undefined | null,
  ): Promise<number | null> {
    const localeCodeRaw = locale != null ? String(locale).trim() : '';
    if (!localeCodeRaw || localeCodeRaw.toLowerCase() === 'en') {
      return null;
    }
    const langRow = await prisma.languages.findFirst({
      where: {
        code: { equals: localeCodeRaw },
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    return langRow?.id ?? null;
  }

export const productTypeMap = {
  EVENT: [product_type.EVENT],
  COURSE: [product_type.COURSE, product_type.PRIVATE_SESSION],
  PRODUCT: [product_type.SINGLE],
  CASH_CARD: [product_type.CASH_CARD],
};

/** External API price: null when missing, invalid, or zero. */
export function toExternalPrice(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return null;
  return n;
}

/** Lowest price from the list; if the minimum is 0, returns the next lowest non-zero price. */
export function resolveMinPrice(prices: number[]): number | null {
  const valid = prices.filter(n => Number.isFinite(n));
  if (valid.length === 0) return null;

  const sortedAsc = [...valid].sort((a, b) => a - b);
  const lowest = sortedAsc[0];
  if (lowest == null) return null;
  if (lowest > 0) return lowest;

  const nonZero = sortedAsc.find(p => p > 0);
  return nonZero ?? null;
}

export function extractEventPrices(
  eventPricings: { price?: unknown }[] | null | undefined,
): number[] {
  return (eventPricings ?? []).map(ep => Number(ep.price));
}

/** True when the event has no listable price (missing, invalid, or only zero prices). */
export function isZeroPricedEvent(
  eventPricings: { price?: unknown }[] | null | undefined,
): boolean {
  return resolveMinPrice(extractEventPrices(eventPricings)) === null;
}

/** Min price for product listings; includes zero-priced and unpriced events. */
export function resolveListingMinPrice(
  eventPricings: { price?: unknown }[] | null | undefined,
): number | null {
  const prices = extractEventPrices(eventPricings);
  const valid = prices.filter(n => Number.isFinite(n));
  if (valid.length === 0) return null;

  const positivePrices = valid.filter(p => p > 0);
  if (positivePrices.length > 0) return Math.min(...positivePrices);

  return null;
}