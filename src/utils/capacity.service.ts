import { prisma } from '@/config/prisma';

type UpdateResult = {
  updatedCount: number;
  createdCount: number;
  deactivatedCount: number;
};

export async function updateScheduleCapacityRecords(options: {
  businessUnitId?: number;
  locationId?: number;
  subLocationId?: number;
}): Promise<UpdateResult> {
  const { businessUnitId, locationId, subLocationId } = options;

  if (!businessUnitId && !locationId && !subLocationId) {
    throw new Error('Must provide one of: businessUnitId, locationId, subLocationId');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  /** ---------------------------------------------------------
   * 1. Fetch products linked to venue
   * --------------------------------------------------------- */
  const productWhere: any = { is_deleted: false };

  if (subLocationId) productWhere.sub_location_id = subLocationId;
  else if (locationId) productWhere.location_id = locationId;
  else if (businessUnitId) productWhere.business_unit_id = businessUnitId;

  const products = await prisma.product.findMany({
    where: productWhere,
    include: {
      sub_location: true,
      location: true,
      business_unit: true,
    },
  });

  if (!products.length) {
    return { updatedCount: 0, createdCount: 0, deactivatedCount: 0 };
  }

  const productIds = products.map(p => p.id);

  /** ---------------------------------------------------------
   * 2. Fetch upcoming active schedules
   * --------------------------------------------------------- */
  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: productIds },
      date: { gte: today },
      is_active: true,
    },
    select: {
      id: true,
      product_id: true,
      business_unit_id: true,
    },
  });

  if (!schedules.length) {
    return { updatedCount: 0, createdCount: 0, deactivatedCount: 0 };
  }

  const scheduleIds = schedules.map(s => s.id);

  /** ---------------------------------------------------------
   * 3. Existing capacity records (grouped per schedule)
   * --------------------------------------------------------- */
  const existingRecords = await prisma.schedule_capacity_record.findMany({
    where: {
      schedule_id: { in: scheduleIds },
    },
  });

  const recordsBySchedule = new Map<number, Map<number, (typeof existingRecords)[0]>>();

  for (const record of existingRecords) {
    if (!recordsBySchedule.has(record.schedule_id)) {
      recordsBySchedule.set(record.schedule_id, new Map());
    }
    recordsBySchedule.get(record.schedule_id)!.set(record.ticket_class_id, record);
  }

  /** ---------------------------------------------------------
   * 4. Organization lookup
   * --------------------------------------------------------- */
  const buIds = [...new Set(schedules.map(s => s.business_unit_id))];

  const businessUnits = await prisma.business_unit.findMany({
    where: { id: { in: buIds } },
    select: { id: true, organization_id: true },
  });

  const orgByBu = new Map<number, number>();
  businessUnits.forEach(bu => orgByBu.set(bu.id, bu.organization_id));

  let updatedCount = 0;
  let createdCount = 0;
  let deactivatedCount = 0;

  /** ---------------------------------------------------------
   * 5. Process each product
   * --------------------------------------------------------- */
  for (const product of products) {
    if (!product.base_price_card_id) continue;

    const productSchedules = schedules.filter(s => s.product_id === product.id);
    if (!productSchedules.length) continue;

    /** Determine capacity source */
    let capacityType: 'FIXED' | 'FLEXIBLE' = 'FIXED';
    let cumulativeCapacity = 0;

    if (product.sub_location) {
      capacityType = product.sub_location.capacity_type;
      cumulativeCapacity = product.sub_location.cumulative_capacity || 0;
    } else if (product.location) {
      capacityType = product.location.capacity_type;
      cumulativeCapacity = product.location.cumulative_capacity || 0;
    } else if (product.business_unit) {
      capacityType = product.business_unit.capacity_type;
      cumulativeCapacity = product.business_unit.cumulative_capacity || 0;
    }

    /** ---------------------------------------------------------
     * 6. Active ticket classes from price card
     * --------------------------------------------------------- */
    const priceCardClasses = await prisma.price_card_class.findMany({
      where: {
        price_card_id: product.base_price_card_id,
        price_card: { is_active: true, is_deleted: false },
      },
      include: {
        ticket_class: true,
      },
    });

    const activeTicketClasses = new Map<number, number>();

    for (const pcc of priceCardClasses) {
      const tc = pcc.ticket_class;
      if (!tc || !tc.is_active || tc.is_deleted) continue;

      /** FIXED capacity must exist for venue */
      let totalCapacity = cumulativeCapacity;

      if (capacityType === 'FIXED') {
        const venueWhere: any = {
          ticket_class_id: tc.id,
          is_active: true,
          is_deleted: false,
        };

        if (product.sub_location_id) {
          venueWhere.sub_location_id = product.sub_location_id;
          venueWhere.venue_type = 'SUB_LOCATION';
        } else if (product.location_id) {
          venueWhere.location_id = product.location_id;
          venueWhere.venue_type = 'LOCATION';
        } else if (product.business_unit_id) {
          venueWhere.business_unit_id = product.business_unit_id;
          venueWhere.venue_type = 'BUSINESS_UNIT';
        }

        const venueCaps = await prisma.venue_capacity.findMany({
          where: venueWhere,
          select: { fixed_capacity: true },
        });

        if (!venueCaps.length) continue; // ❌ Not allowed in venue

        const caps = venueCaps.map(v => v.fixed_capacity).filter((c): c is number => c !== null);

        totalCapacity = caps.length ? Math.max(...caps) : cumulativeCapacity;
      }

      activeTicketClasses.set(tc.id, totalCapacity);
    }

    /** ---------------------------------------------------------
     * 7. Apply to schedules
     * --------------------------------------------------------- */
    for (const schedule of productSchedules) {
      const orgId = orgByBu.get(schedule.business_unit_id);
      if (!orgId) continue;

      const scheduleRecords = recordsBySchedule.get(schedule.id) ?? new Map();

      /** Create / Update */
      for (const [ticketClassId, totalCapacity] of activeTicketClasses.entries()) {
        const existing = scheduleRecords.get(ticketClassId);

        if (existing) {
          if (existing.total_capacity !== totalCapacity || !existing.is_active) {
            const diff = totalCapacity - existing.total_capacity;
            const remaining = Math.max(0, existing.remaining_capacity + diff);

            await prisma.schedule_capacity_record.update({
              where: { id: existing.id },
              data: {
                total_capacity: totalCapacity,
                remaining_capacity: remaining,
                is_active: true,
                is_flexible: capacityType === 'FLEXIBLE',
              },
            });

            updatedCount++;
          }
        } else {
          await prisma.schedule_capacity_record.create({
            data: {
              organization_id: orgId,
              business_unit_id: schedule.business_unit_id,
              product_id: product.id,
              schedule_id: schedule.id,
              ticket_class_id: ticketClassId,
              total_capacity: totalCapacity,
              remaining_capacity: totalCapacity,
              reserved_capacity: 0,
              sold_capacity: 0,
              is_active: true,
              is_deleted: false,
              is_flexible: capacityType === 'FLEXIBLE',
            },
          });

          createdCount++;
        }
      }

      /** Deactivate removed ticket classes */
      for (const record of scheduleRecords.values()) {
        if (
          record.product_id === product.id &&
          record.is_active &&
          !activeTicketClasses.has(record.ticket_class_id)
        ) {
          await prisma.schedule_capacity_record.update({
            where: { id: record.id },
            data: { is_active: false },
          });

          deactivatedCount++;
        }
      }
    }
  }

  return {
    updatedCount,
    createdCount,
    deactivatedCount,
  };
}
