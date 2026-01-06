import { prisma } from '@/config/prisma';

/**
 * Updates schedule_capacity_record for all upcoming schedules when capacity changes
 * in business unit, location, or sub location masters.
 * Also handles addition/removal of ticket classes in the product's base price card.
 *
 * @param options - Configuration object
 * @param options.businessUnitId - Business unit ID (if updating from BU)
 * @param options.locationId - Location ID (if updating from location)
 * @param options.subLocationId - Sub location ID (if updating from sub location)
 * @returns Promise with count of updated, created, and deactivated records
 */
export async function updateScheduleCapacityRecords(options: {
  businessUnitId?: number;
  locationId?: number;
  subLocationId?: number;
}): Promise<{
  updatedCount: number;
  createdCount: number;
  deactivatedCount: number;
}> {
  const { businessUnitId, locationId, subLocationId } = options;

  let venueType: 'BUSINESS_UNIT' | 'LOCATION' | 'SUB_LOCATION' | null = null;
  let venueId: number | null = null;

  if (subLocationId) {
    venueType = 'SUB_LOCATION';
    venueId = subLocationId;
  } else if (locationId) {
    venueType = 'LOCATION';
    venueId = locationId;
  } else if (businessUnitId) {
    venueType = 'BUSINESS_UNIT';
    venueId = businessUnitId;
  }

  if (!venueType || !venueId) {
    throw new Error('Must provide one of: businessUnitId, locationId, or subLocationId');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Find products linked to the venue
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

  if (products.length === 0) {
    return { updatedCount: 0, createdCount: 0, deactivatedCount: 0 };
  }

  const productIds = products.map(p => p.id);

  // Find all upcoming active schedules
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

  if (schedules.length === 0) {
    return { updatedCount: 0, createdCount: 0, deactivatedCount: 0 };
  }

  const scheduleIds = schedules.map(s => s.id);

  // Existing capacity records
  const capacityRecords = await prisma.schedule_capacity_record.findMany({
    where: {
      schedule_id: { in: scheduleIds },
      // Include both active and inactive to detect removed classes
    },
    include: {
      product: {
        include: {
          sub_location: true,
          location: true,
          business_unit: true,
        },
      },
    },
  });

  const existingRecordsMap = new Map<string, (typeof capacityRecords)[0]>();
  for (const record of capacityRecords) {
    const key = `${record.schedule_id}_${record.ticket_class_id}`;
    existingRecordsMap.set(key, record);
  }

  // Group schedules by product
  const schedulesByProduct = new Map<number, typeof schedules>();
  for (const schedule of schedules) {
    const list = schedulesByProduct.get(schedule.product_id) || [];
    list.push(schedule);
    schedulesByProduct.set(schedule.product_id, list);
  }

  // Get organization IDs
  const businessUnitIds = [...new Set(schedules.map(s => s.business_unit_id))];
  const businessUnits = await prisma.business_unit.findMany({
    where: { id: { in: businessUnitIds } },
    select: { id: true, organization_id: true },
  });
  const orgIdByBuId = new Map<number, number>();
  for (const bu of businessUnits) {
    orgIdByBuId.set(bu.id, bu.organization_id);
  }

  let totalUpdated = 0;
  let totalCreated = 0;
  let totalDeactivated = 0;

  // Process each product
  for (const product of products) {
    const productSchedules = schedulesByProduct.get(product.id) || [];
    if (productSchedules.length === 0 || !product.base_price_card_id) continue;

    // Determine capacity source
    let capacitySource: any = null;
    let capacityType = 'FIXED';
    let cumulativeCapacity = 0;

    if (product.sub_location) {
      capacitySource = product.sub_location;
      capacityType = product.sub_location.capacity_type;
      cumulativeCapacity = product.sub_location.cumulative_capacity || 0;
    } else if (product.location) {
      capacitySource = product.location;
      capacityType = product.location.capacity_type;
      cumulativeCapacity = product.location.cumulative_capacity || 0;
    } else if (product.business_unit) {
      capacitySource = product.business_unit;
      capacityType = product.business_unit.capacity_type;
      cumulativeCapacity = product.business_unit.cumulative_capacity || 0;
    }

    // Get current active ticket classes from base price card
    const currentPriceCardClasses = await prisma.price_card_class.findMany({
      where: {
        price_card_id: product.base_price_card_id,
        price_card: { is_deleted: false, is_active: true },
      },
      include: {
        ticket_class: true,
      },
    });

    // Build set of currently active ticket class IDs
    const activeTicketClassIds = new Set<number>();
    const capacityByTicketClass = new Map<number, number>();

    for (const pcc of currentPriceCardClasses) {
      const tc = pcc.ticket_class;
      if (!tc || tc.is_deleted || !tc.is_active) continue;

      activeTicketClassIds.add(tc.id);

      let totalCapacity = cumulativeCapacity;

      if (capacityType === 'FIXED' && capacitySource) {
        const venueWhere: any = {
          ticket_class_id: tc.id,
          is_deleted: false,
          is_active: true,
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

        if (venueCaps.length > 0) {
          const caps = venueCaps.map(v => v.fixed_capacity).filter((c): c is number => c !== null);
          totalCapacity = caps.length > 0 ? Math.max(...caps) : cumulativeCapacity;
        }
      }

      capacityByTicketClass.set(tc.id, totalCapacity);
    }

    // Process each schedule of this product
    for (const schedule of productSchedules) {
      const organizationId = orgIdByBuId.get(schedule.business_unit_id);
      if (!organizationId) continue;

      // 1. Handle currently active ticket classes (update or create)
      for (const [ticketClassId, totalCapacity] of capacityByTicketClass.entries()) {
        const key = `${schedule.id}_${ticketClassId}`;
        const existing = existingRecordsMap.get(key);

        if (existing) {
          // Only update if still active and capacity changed
          if (existing.is_active && existing.total_capacity !== totalCapacity) {
            const capacityDiff = totalCapacity - existing.total_capacity;
            const newRemaining = Math.max(0, existing.remaining_capacity + capacityDiff);

            await prisma.schedule_capacity_record.update({
              where: { id: existing.id },
              data: {
                total_capacity: totalCapacity,
                remaining_capacity: newRemaining,
                is_flexible: capacityType === 'FLEXIBLE',
                is_active: true, // ensure it's active
              },
            });
            totalUpdated++;
          } else if (!existing.is_active) {
            // Reactivate if it was previously deactivated
            await prisma.schedule_capacity_record.update({
              where: { id: existing.id },
              data: {
                total_capacity: totalCapacity,
                remaining_capacity: totalCapacity, // reset since it was inactive
                reserved_capacity: 0,
                sold_capacity: 0,
                is_active: true,
                is_flexible: capacityType === 'FLEXIBLE',
              },
            });
            totalUpdated++;
          }
        } else {
          // New ticket class added → create record
          await prisma.schedule_capacity_record.create({
            data: {
              organization_id: organizationId,
              business_unit_id: schedule.business_unit_id,
              product_id: product.id,
              schedule_id: schedule.id,
              ticket_class_id: ticketClassId,
              total_capacity: totalCapacity,
              remaining_capacity: totalCapacity,
              reserved_capacity: 0,
              sold_capacity: 0,
              is_flexible: capacityType === 'FLEXIBLE',
              is_active: true,
              is_deleted: false,
            },
          });
          totalCreated++;
        }
      }

      // 2. Deactivate capacity records for ticket classes no longer in price card
      // Check all existing records for this schedule
      for (const record of capacityRecords) {
        if (
          record.schedule_id === schedule.id &&
          record.product_id === product.id &&
          !activeTicketClassIds.has(record.ticket_class_id) &&
          record.is_active
        ) {
          await prisma.schedule_capacity_record.update({
            where: { id: record.id },
            data: {
              is_active: false,
              // Optionally mark as deleted if you prefer hard logic
              // is_deleted: true,
            },
          });
          totalDeactivated++;
        }
      }
    }
  }

  return {
    updatedCount: totalUpdated,
    createdCount: totalCreated,
    deactivatedCount: totalDeactivated,
  };
}
