import { prisma } from '@/config/prisma';

/** Addon id that skips product linkage and schedule stock checks (e.g. courier). */
export const BYPASS_PRODUCT_ADDON_VALIDATION_ID = 99;

export function isBypassProductAddonValidation(addonId: number): boolean {
  return addonId === BYPASS_PRODUCT_ADDON_VALIDATION_ID;
}

export async function fetchAddonsForReservation(addonIds: number[]) {
  const regularIds = addonIds.filter(id => !isBypassProductAddonValidation(id));
  const bypassIds = addonIds.filter(id => isBypassProductAddonValidation(id));

  const [regularRows, bypassRows] = await Promise.all([
    regularIds.length > 0
      ? prisma.addon.findMany({
          where: {
            id: { in: regularIds },
            is_deleted: false,
            is_active: true,
            show_on_product_page: true,
          },
          select: { id: true, name: true, price: true },
        })
      : Promise.resolve([]),
    bypassIds.length > 0
      ? prisma.addon.findMany({
          where: {
            id: { in: bypassIds },
            is_deleted: false,
            is_active: true,
          },
          select: { id: true, name: true, price: true },
        })
      : Promise.resolve([]),
  ]);

  return [...regularRows, ...bypassRows];
}

export function mapPayloadAddonsToReservationSelected(
  productId: number,
  addonInput: Array<{ id?: number | string; quantity?: number }>,
  productAddonAllowed: Set<string>,
  addonById: Map<number, { price: number; name: string | null }>,
): Array<{ id: number; quantity: number; price: number }> {
  const selected: Array<{ id: number; quantity: number; price: number }> = [];

  for (const addon of addonInput) {
    const addonId = Number(addon.id);
    const quantity = Number(addon.quantity ?? 0);
    if (!Number.isFinite(addonId) || addonId <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
      continue;
    }

    if (
      !isBypassProductAddonValidation(addonId) &&
      !productAddonAllowed.has(`${productId}:${addonId}`)
    ) {
      throw new Error(`Addon ${addonId} is not configured for product ${productId}`);
    }

    const row = addonById.get(addonId);
    if (!row) {
      throw new Error(`Addon ${addonId} was not found or is inactive`);
    }

    selected.push({
      id: addonId,
      quantity,
      price: row.price,
    });
  }

  return selected;
}
