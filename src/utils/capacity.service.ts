import { prisma } from '@/config/prisma';

/**
 * Updates schedule_capacity_record for all upcoming schedules when capacity changes
 * in business unit, location, or sub location masters.
 *
 * @param options - Configuration object
 * @param options.businessUnitId - Business unit ID (if updating from BU)
 * @param options.locationId - Location ID (if updating from location)
 * @param options.subLocationId - Sub location ID (if updating from sub location)
 * @returns Promise with count of updated and created records
 */
export async function updateScheduleCapacityRecords(options: {
  businessUnitId?: number;
  locationId?: number;
  subLocationId?: number;
}): Promise<{ updatedCount: number; createdCount: number }> {
  const { businessUnitId, locationId, subLocationId } = options;

  // Determine which venue type we're updating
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

  // Get today's date (start of day) to filter only upcoming schedules
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Find all products linked to this venue
  // Note: Products are directly linked to one venue (BU, location, or sub_location)
  // Each product's capacity comes from its own venue hierarchy
  const productWhere: any = {
    is_deleted: false,
  };

  if (subLocationId) {
    productWhere.sub_location_id = subLocationId;
  } else if (locationId) {
    productWhere.location_id = locationId;
  } else if (businessUnitId) {
    productWhere.business_unit_id = businessUnitId;
  }

  const products = await prisma.product.findMany({
    where: productWhere,
    include: {
      sub_location: true,
      location: true,
      business_unit: true,
    },
  });

  if (products.length === 0) {
    return { updatedCount: 0, createdCount: 0 };
  }

  const productIds = products.map(p => p.id);

  // Find all upcoming schedules for these products
  const schedules = await prisma.schedule.findMany({
    where: {
      product_id: { in: productIds },
      date: {
        gte: today, // Only upcoming schedules
      },
      is_active: true,
    },
    select: {
      id: true,
      product_id: true,
      business_unit_id: true,
    },
  });

  if (schedules.length === 0) {
    return { updatedCount: 0, createdCount: 0 };
  }

  const scheduleIds = schedules.map(s => s.id);

  // Get all existing capacity records for these schedules
  const capacityRecords = await prisma.schedule_capacity_record.findMany({
    where: {
      schedule_id: { in: scheduleIds },
      is_deleted: false,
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

  // Create a map of existing records by schedule_id + ticket_class_id for quick lookup
  // Key format: `${schedule_id}_${ticket_class_id}`
  const existingRecordsMap = new Map<string, typeof capacityRecords[0]>();
  for (const record of capacityRecords) {
    const key = `${record.schedule_id}_${record.ticket_class_id}`;
    existingRecordsMap.set(key, record);
  }

  // Group schedules by product for efficient processing
  const schedulesByProduct = new Map<number, typeof schedules>();
  for (const schedule of schedules) {
    const productId = schedule.product_id;
    if (!schedulesByProduct.has(productId)) {
      schedulesByProduct.set(productId, []);
    }
    schedulesByProduct.get(productId)!.push(schedule);
  }

  let totalUpdated = 0;
  let totalCreated = 0;

  // Get organization IDs for schedules (needed for creating new records)
  const businessUnitIds = [...new Set(schedules.map(s => s.business_unit_id))];
  const businessUnits = await prisma.business_unit.findMany({
    where: {
      id: { in: businessUnitIds },
    },
    select: {
      id: true,
      organization_id: true,
    },
  });
  const orgIdByBuId = new Map<number, number>();
  for (const bu of businessUnits) {
    orgIdByBuId.set(bu.id, bu.organization_id);
  }

  // Process each product
  for (const product of products) {
    const productSchedules = schedulesByProduct.get(product.id) || [];
    if (productSchedules.length === 0) continue;

    // Determine capacity source based on product hierarchy (same logic as getProductCapacityData)
    let capacitySource: any = null;
    let capacityType: string = 'FIXED';
    let cumulativeCapacity: number = 0;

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

    // Get all ticket classes for this product's base price card
    if (!product.base_price_card_id) {
      continue; // Skip products without base price card
    }

    const priceCardClasses = await prisma.price_card_class.findMany({
      where: {
        price_card_id: product.base_price_card_id,
        price_card: {
          is_deleted: false,
          is_active: true,
        },
      },
      include: {
        ticket_class: true,
      },
    });

    // Calculate new capacity for each ticket class
    const capacityByTicketClass = new Map<number, number>();

    for (const priceCardClass of priceCardClasses) {
      if (
        !priceCardClass.ticket_class ||
        !priceCardClass.ticket_class.is_active ||
        priceCardClass.ticket_class.is_deleted
      ) {
        continue;
      }

      const ticketClassId = priceCardClass.ticket_class.id;
      let totalCapacity = 0;

      if (capacityType === 'FIXED' && capacitySource) {
        // Get capacity from venue_capacity table
        let venueWhereCondition: any = {
          ticket_class_id: ticketClassId,
          is_deleted: false,
          is_active: true,
        };

        if (product.sub_location_id) {
          venueWhereCondition.sub_location_id = product.sub_location_id;
          venueWhereCondition.venue_type = 'SUB_LOCATION';
        } else if (product.location_id) {
          venueWhereCondition.location_id = product.location_id;
          venueWhereCondition.venue_type = 'LOCATION';
        } else if (product.business_unit_id) {
          venueWhereCondition.business_unit_id = product.business_unit_id;
          venueWhereCondition.venue_type = 'BUSINESS_UNIT';
        }

        const venueCapacities = await prisma.venue_capacity.findMany({
          where: venueWhereCondition,
          select: {
            fixed_capacity: true,
          },
        });

        // Use the maximum capacity found, or fallback to cumulative capacity
        if (venueCapacities.length > 0) {
          const capacities = venueCapacities
            .map(vc => vc.fixed_capacity)
            .filter(cap => cap !== null) as number[];
          totalCapacity = capacities.length > 0 ? Math.max(...capacities) : cumulativeCapacity;
        } else {
          totalCapacity = cumulativeCapacity;
        }
      } else {
        // FLEXIBLE: Use cumulative capacity from the source
        totalCapacity = cumulativeCapacity;
      }

      capacityByTicketClass.set(ticketClassId, totalCapacity);
    }

    // Process each schedule for this product
    for (const schedule of productSchedules) {
      const organizationId = orgIdByBuId.get(schedule.business_unit_id);
      if (!organizationId) {
        console.warn(`Organization ID not found for business_unit_id: ${schedule.business_unit_id}`);
        continue;
      }

      // For each ticket class, check if record exists and update/create accordingly
      for (const [ticketClassId, totalCapacity] of capacityByTicketClass.entries()) {
        const recordKey = `${schedule.id}_${ticketClassId}`;
        const existingRecord = existingRecordsMap.get(recordKey);

        if (existingRecord) {
          // Record exists - update it if capacity changed
          if (existingRecord.total_capacity !== totalCapacity) {
            // Calculate the difference in total capacity
            const capacityDiff = totalCapacity - existingRecord.total_capacity;

            // Update remaining capacity by the difference
            // Note: We preserve reserved_capacity and sold_capacity, only adjust remaining
            const newRemainingCapacity = Math.max(0, existingRecord.remaining_capacity + capacityDiff);

            await prisma.schedule_capacity_record.update({
              where: { id: existingRecord.id },
              data: {
                total_capacity: totalCapacity,
                remaining_capacity: newRemainingCapacity,
                is_flexible: capacityType === 'FLEXIBLE',
              },
            });

            totalUpdated++;
          }
        } else {
          // Record doesn't exist - create it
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
    }
  }

  return { updatedCount: totalUpdated, createdCount: totalCreated };
}

