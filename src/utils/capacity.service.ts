import { prisma } from '@/config/prisma';
import pLimit from 'p-limit';

const limit = pLimit(10); // Slightly higher concurrency is safe with transactions

export async function updateScheduleCapacityRecords(options: {
  businessUnitId?: number;
  locationId?: number;
  subLocationId?: number;
}): Promise<string> {
  const { businessUnitId, locationId, subLocationId } = options;

  if (!businessUnitId && !locationId && !subLocationId) {
    throw new Error('Must provide one of: businessUnitId, locationId, subLocationId');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  /* 1. Fetch Products with hierarchy */
  const productWhere: any = { is_deleted: false };
  if (subLocationId) productWhere.sub_location_id = subLocationId;
  else if (locationId) productWhere.location_id = locationId;
  else if (businessUnitId) productWhere.business_unit_id = businessUnitId;

  const products = await prisma.product.findMany({
    where: productWhere,
    include: { sub_location: true, location: true, business_unit: true },
  });

  if (!products.length) return 'No products found.';

  /* 2. Fetch Active Future Schedules */
  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: products.map(p => p.id) },
      start_datetime: { gte: today },
      is_active: true,
    },
  });

  if (!schedules.length) return 'No active schedules found to update.';

  /* 3. Preload all existing records for these schedules */
  const existingRecords = await prisma.schedule_capacity_record.findMany({
    where: { schedule_id: { in: schedules.map(s => s.id) } },
  });

  // Map: scheduleId -> Map: ticketClassId -> record
  const recordsBySchedule = new Map<number, Map<number, any>>();
  existingRecords.forEach(r => {
    if (!recordsBySchedule.has(r.schedule_id)) recordsBySchedule.set(r.schedule_id, new Map());
    recordsBySchedule.get(r.schedule_id)!.set(r.ticket_class_id, r);
  });

  /* 4. Preload Organization IDs */
  const buIds = [...new Set(schedules.map(s => s.business_unit_id))];
  const bus = await prisma.business_unit.findMany({
    where: { id: { in: buIds } },
    select: { id: true, organization_id: true }
  });
  const orgMap = new Map(bus.map(b => [b.id, b.organization_id]));

  let updatedCount = 0;
  let createdCount = 0;
  let deactivatedCount = 0;

  /* 5. Process Products & Venues */
  for (const product of products) {
    const productSchedules = schedules.filter(s => s.product_id === product.id);
    if (!productSchedules.length) continue;

    // Determine Capacity Logic
    const source = product.sub_location || product.location || product.business_unit;
    const capacityType = source?.capacity_type ?? 'FIXED';
    const cumulativeCap = source?.cumulative_capacity ?? 0;

    // Fetch Venue Capacity (Source of Truth)
    const venueCapacities = await prisma.venue_capacity.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        ...(product.sub_location_id ? { sub_location_id: product.sub_location_id } : 
           product.location_id ? { location_id: product.location_id } : 
           { business_unit_id: product.business_unit_id })
      },
      include: { ticket_class: true }
    });

    const activeTCs = new Map<number, number>();
    venueCapacities.forEach(vc => {
      if (vc.ticket_class?.is_active && !vc.ticket_class?.is_deleted) {
        activeTCs.set(vc.ticket_class_id, capacityType === 'FIXED' ? (vc.fixed_capacity ?? 0) : cumulativeCap);
      }
    });

    /* 6. Execute Schedule Updates Concurrently */
    await Promise.all(productSchedules.map(schedule => limit(async () => {
      const orgId = orgMap.get(schedule.business_unit_id);
      if (!orgId) return;

      const currentRecords = recordsBySchedule.get(schedule.id) ?? new Map();
      const transactions: any[] = [];

      // A. Create or Update
      for (const [tcId, totalCap] of activeTCs.entries()) {
        const existing = currentRecords.get(tcId);

        if (!existing) {
          transactions.push(prisma.schedule_capacity_record.create({
            data: {
              organization_id: orgId,
              business_unit_id: schedule.business_unit_id,
              product_id: product.id,
              schedule_id: schedule.id,
              ticket_class_id: tcId,
              total_capacity: totalCap,
              remaining_capacity: totalCap,
              reserved_capacity: 0,
              sold_capacity: 0,
              is_flexible: capacityType === 'FLEXIBLE',
            }
          }));
          createdCount++;
        } else if (existing.total_capacity !== totalCap || !existing.is_active) {
          const diff = totalCap - existing.total_capacity;
          
          transactions.push(prisma.schedule_capacity_record.update({
            where: { id: existing.id },
            data: {
              total_capacity: totalCap,
              // ATOMIC UPDATE: Let DB handle the math to avoid race conditions
              remaining_capacity: { increment: diff }, 
              is_active: true,
              is_flexible: capacityType === 'FLEXIBLE'
            }
          }));
          updatedCount++;
        }
      }

      // B. Deactivate missing ones
      for (const record of currentRecords.values()) {
        if (record.is_active && !activeTCs.has(record.ticket_class_id)) {
          transactions.push(prisma.schedule_capacity_record.update({
            where: { id: record.id },
            data: { is_active: false }
          }));
          deactivatedCount++;
        }
      }

      // Run all operations for THIS schedule in a single transaction
      if (transactions.length > 0) {
        await prisma.$transaction(transactions);
      }
    })));
  }

  return `Sync Complete: ${createdCount} created, ${updatedCount} updated, ${deactivatedCount} deactivated.`;
}