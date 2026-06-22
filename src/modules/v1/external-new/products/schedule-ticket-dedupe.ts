import type { EventPricingTicketRow } from '../utils/schedule-sale-channel-access';
import type { Decimal } from '@prisma/client/runtime/client';

export type ExternalSeatClassPricingEntry = {
  class_id: number;
  class_name: string | null;
  class_color: string | null;
  price: Decimal;
  price_variants: Array<{
    name: string;
    price: Decimal;
    det_section_code: string | null;
    display_det_section_code: string | null;
  }>;
};

export function dedupeSeatClassPricingByMaxPriceVariant(
  classes: ExternalSeatClassPricingEntry[],
): ExternalSeatClassPricingEntry[] {
  return classes.map(entry => {
    const variants = entry.price_variants ?? [];
    if (variants.length <= 1) {
      return entry;
    }

    let best = variants[0]!;
    let bestPrice = Number(best.price ?? 0);
    for (let i = 1; i < variants.length; i++) {
      const variant = variants[i]!;
      const price = Number(variant.price ?? 0);
      if (price > bestPrice) {
        bestPrice = price;
        best = variant;
      }
    }

    return {
      ...entry,
      price: best.price,
      price_variants: [best],
    };
  });
}

export type ExternalScheduleTicketGroup = {
  class_id: number | undefined;
  class_name: string | undefined;
  types: Array<{
    type_id: number;
    type_name: string;
    price: number;
  }>;
};

export function dedupeEventPricingsByMaxPrice(
  pricings: EventPricingTicketRow[],
): EventPricingTicketRow[] {
  const bestByClassType = new Map<string, EventPricingTicketRow>();
  for (const pricing of pricings) {
    const classId = pricing.ticket_class?.id;
    const typeId = pricing.ticket_type?.id;
    if (classId == null || typeId == null) continue;
    const key = `${classId}:${typeId}`;
    const price = Number(pricing.price ?? 0);
    const existing = bestByClassType.get(key);
    if (!existing || price > Number(existing.price ?? 0)) {
      bestByClassType.set(key, pricing);
    }
  }
  return Array.from(bestByClassType.values());
}

export function dedupeTicketGroupsByMaxPrice(
  tickets: ExternalScheduleTicketGroup[],
): ExternalScheduleTicketGroup[] {
  const bestByClassType = new Map<
    string,
    {
      class_id: number | undefined;
      class_name: string | undefined;
      type_id: number;
      type_name: string;
      price: number;
    }
  >();

  for (const group of tickets) {
    const classId = group.class_id;
    const className = group.class_name;
    for (const type of group.types ?? []) {
      if (type.type_id == null) continue;
      const price = Number(type.price ?? 0);
      if (!Number.isFinite(price)) continue;
      const key = `${classId ?? ''}:${type.type_id}`;
      const existing = bestByClassType.get(key);
      if (!existing || price > existing.price) {
        bestByClassType.set(key, {
          class_id: classId,
          class_name: className,
          type_id: type.type_id,
          type_name: type.type_name,
          price,
        });
      }
    }
  }

  const byClass = new Map<string, ExternalScheduleTicketGroup>();
  for (const entry of bestByClassType.values()) {
    const classKey = String(entry.class_id ?? entry.class_name ?? '');
    let group = byClass.get(classKey);
    if (!group) {
      group = {
        class_id: entry.class_id,
        class_name: entry.class_name,
        types: [],
      };
      byClass.set(classKey, group);
    }
    group.types.push({
      type_id: entry.type_id,
      type_name: entry.type_name,
      price: entry.price,
    });
  }

  return Array.from(byClass.values());
}
