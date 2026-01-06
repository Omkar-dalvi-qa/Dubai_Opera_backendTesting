import { prisma } from '@/config/prisma';
import pLimit from 'p-limit';

type UpdateResult = {
  updatedCount: number;
  createdCount: number;
  deactivatedCount: number;
};

const limit = pLimit(8);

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

  /* -------------------------------------------------------
   * 1. Products
   * ------------------------------------------------------- */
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

  /* -------------------------------------------------------
   * 2. Schedules
   * ------------------------------------------------------- */
  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: products.map(p => p.id) },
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

  /* -------------------------------------------------------
   * 3. Existing capacity records (preloaded once)
   * ------------------------------------------------------- */
  const existingRecords = await prisma.schedule_capacity_record.findMany({
    where: { schedule_id: { in: schedules.map(s => s.id) } },
  });

  const recordsBySchedule = new Map<number, Map<number, (typeof existingRecords)[0]>>();
  for (const r of existingRecords) {
    if (!recordsBySchedule.has(r.schedule_id)) {
      recordsBySchedule.set(r.schedule_id, new Map());
    }
    recordsBySchedule.get(r.schedule_id)!.set(r.ticket_class_id, r);
  }

  /* -------------------------------------------------------
   * 4. Organization lookup
   * ------------------------------------------------------- */
  const buIds = [...new Set(schedules.map(s => s.business_unit_id))];
  const businessUnits = await prisma.business_unit.findMany({
    where: { id: { in: buIds } },
    select: { id: true, organization_id: true },
  });

  const orgByBu = new Map<number, number>();
  businessUnits.forEach(bu => orgByBu.set(bu.id, bu.organization_id));

  /* -------------------------------------------------------
   * 5. Group schedules by product (optimization)
   * ------------------------------------------------------- */
  const schedulesByProduct = new Map<number, typeof schedules>();
  for (const s of schedules) {
    const list = schedulesByProduct.get(s.product_id) ?? [];
    list.push(s);
    schedulesByProduct.set(s.product_id, list);
  }

  let updatedCount = 0;
  let createdCount = 0;
  let deactivatedCount = 0;

  /* -------------------------------------------------------
   * 6. Process each product
   * ------------------------------------------------------- */
  for (const product of products) {
    const productSchedules = schedulesByProduct.get(product.id);
    if (!productSchedules?.length) continue;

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

    /* -------------------------------------------------------
     * 7. Venue capacity = source of truth (ONE QUERY)
     * ------------------------------------------------------- */
    const venueWhere: any = { is_active: true, is_deleted: false };

    if (product.sub_location_id) venueWhere.sub_location_id = product.sub_location_id;
    else if (product.location_id) venueWhere.location_id = product.location_id;
    else venueWhere.business_unit_id = product.business_unit_id;

    const venueCapacities = await prisma.venue_capacity.findMany({
      where: venueWhere,
      select: {
        ticket_class_id: true,
        fixed_capacity: true,
        ticket_class: {
          select: { is_active: true, is_deleted: true },
        },
      },
    });

    const activeTicketClasses = new Map<number, number>();

    for (const vc of venueCapacities) {
      if (!vc.ticket_class || vc.ticket_class.is_deleted || !vc.ticket_class.is_active) {
        continue;
      }

      const totalCapacity =
        capacityType === 'FIXED' && vc.fixed_capacity !== null
          ? vc.fixed_capacity
          : cumulativeCapacity;

      activeTicketClasses.set(vc.ticket_class_id, totalCapacity);
    }

    /* -------------------------------------------------------
     * 8. CONCURRENT schedule processing (p-limit)
     * ------------------------------------------------------- */
    await Promise.all(
      productSchedules.map(schedule =>
        limit(async () => {
          const orgId = orgByBu.get(schedule.business_unit_id);
          if (!orgId) return;

          const scheduleRecords = recordsBySchedule.get(schedule.id) ?? new Map();

          const ops: Promise<any>[] = [];

          /* Create / Update */
          for (const [ticketClassId, totalCapacity] of activeTicketClasses.entries()) {
            const existing = scheduleRecords.get(ticketClassId);

            if (existing) {
              if (!existing.is_active || existing.total_capacity !== totalCapacity) {
                const diff = totalCapacity - existing.total_capacity;
                const remaining = Math.max(0, existing.remaining_capacity + diff);

                ops.push(
                  prisma.schedule_capacity_record
                    .update({
                      where: { id: existing.id },
                      data: {
                        total_capacity: totalCapacity,
                        remaining_capacity: remaining,
                        is_active: true,
                        is_flexible: capacityType === 'FLEXIBLE',
                      },
                    })
                    .then(() => updatedCount++),
                );
              }
            } else {
              ops.push(
                prisma.schedule_capacity_record
                  .create({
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
                  })
                  .then(() => createdCount++),
              );
            }
          }

          /* Deactivate removed */
          for (const record of scheduleRecords.values()) {
            if (
              record.product_id === product.id &&
              record.is_active &&
              !activeTicketClasses.has(record.ticket_class_id)
            ) {
              ops.push(
                prisma.schedule_capacity_record
                  .update({
                    where: { id: record.id },
                    data: { is_active: false },
                  })
                  .then(() => deactivatedCount++),
              );
            }
          }

          await Promise.all(ops);
        }),
      ),
    );
  }

  return {
    updatedCount,
    createdCount,
    deactivatedCount,
  };
}
