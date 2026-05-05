import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { formatDate, formatRelativeTime, formatTime, maskCustomerId, toTitleCase } from './dashboard.utils';

export class DashboardService {
  private async getOrganizationCurrency(organizationId: number | null) {
    if (!organizationId) return { code: '', symbol: '' };

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        currency: {
          select: {
            code: true,
            symbol: true,
          },
        },
      },
    });

    return org?.currency ?? { code: '', symbol: '' };
  }

  private async getSaleChannelsForBusinessUnit(businessUnitId: number | null) {
    if (!businessUnitId) {
      return prisma.sale_channel.findMany({
        where: {
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
          name: true,
          code: true,
        },
        orderBy: {
          name: 'asc',
        },
      });
    }

    const setting = await prisma.business_unit_setting.findFirst({
      where: {
        business_unit_id: businessUnitId,
        setting_key: 'SEAT_LAYOUT_SOCKET',
        is_deleted: false,
        is_active: true,
      },
      select: {
        setting_metadata: true,
      },
    });

    const channelIds = Array.isArray((setting?.setting_metadata as any)?.sales_channels)
      ? ((setting?.setting_metadata as any).sales_channels as Array<{ sale_channel_id?: number; socket_enabled?: boolean }>)
          .filter(item => item?.socket_enabled)
          .map(item => Number(item.sale_channel_id))
          .filter(id => Number.isFinite(id) && id > 0)
      : [];

    if (channelIds.length === 0) {
      return prisma.sale_channel.findMany({
        where: {
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
          name: true,
          code: true,
        },
        orderBy: {
          name: 'asc',
        },
      });
    }

    return prisma.sale_channel.findMany({
      where: {
        id: { in: channelIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async getDashboardFiltersData(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit, location, sub_location } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const organisationDetails = await prisma.organization.findFirst({
      where: { id: organization },
      select: { id: true, name: true, has_location: true, has_sublocation: true },
    });

    const hasLocations    = organisationDetails?.has_location    ?? false;
    const hasSubLocations = organisationDetails?.has_sublocation ?? false;

    const activeBuId      = query.active_bu_id      ? Number(query.active_bu_id)      : null;
    const businessUnitId  = query.business_unit_id  ? Number(query.business_unit_id)  : activeBuId;
    const locationId      = query.location_id       ? Number(query.location_id)       : null;
    const subLocationId   = query.sub_location_id   ? Number(query.sub_location_id)   : null;

    /* ---------------- BUSINESS UNITS ---------------- */
    const businessUnitWhere: any = {
      organization_id: organization,
      is_deleted: false,
      is_active: true,
      ...(business_unit?.length ? { id: { in: business_unit } } : {}),
    };

    if (activeBuId) {
      businessUnitWhere.id = activeBuId;
    }

    const businessUnits = await prisma.business_unit.findMany({
      where: businessUnitWhere,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });

    /* ---------------- LOCATIONS (only if org has locations) ---------------- */
    let locations: { id: number; name: string; business_unit_id: number | null }[] = [];

    if (hasLocations) {
      const locationWhere: any = {
        is_deleted: false,
        is_active: true,
        ...(businessUnitId ? { business_unit_id: businessUnitId } : {}),
        ...(!businessUnitId && business_unit?.length ? { business_unit_id: { in: business_unit } } : {}),
        ...(location?.length ? { id: { in: location } } : {}),
      };

      locations = await prisma.location.findMany({
        where: locationWhere,
        select: { id: true, name: true, business_unit_id: true },
        orderBy: { name: 'asc' },
      });
    }

    /* ---------------- SUB LOCATIONS (only if org has sub locations) ---------------- */
    let subLocations: { id: number; name: string; location_id: number | null }[] = [];

    if (hasSubLocations) {
      const subLocationWhere: any = {
        is_deleted: false,
        is_active: true,
        ...(locationId ? { location_id: locationId } : {}),
        ...(businessUnitId && !locationId ? { location: { business_unit_id: businessUnitId } } : {}),
        ...(!businessUnitId && business_unit?.length ? { location: { business_unit_id: { in: business_unit } } } : {}),
        ...(sub_location?.length ? { id: { in: sub_location } } : {}),
      };

      subLocations = await prisma.sub_location.findMany({
        where: subLocationWhere,
        select: { id: true, name: true, location_id: true },
        orderBy: { name: 'asc' },
      });
    }

    /* ---------------- SALE CHANNELS ---------------- */
    const saleChannels = await this.getSaleChannelsForBusinessUnit(businessUnitId);

    /* ---------------- RESPONSE ---------------- */
    return {
      has_locations:    hasLocations,
      has_sub_locations: hasSubLocations,
      active_bu_id:     activeBuId,
      business_unit_id: businessUnitId,
      location_id:      locationId,
      sub_location_id:  subLocationId,
      business_units:   businessUnits,
      locations,
      sub_locations:    subLocations,
      sale_channels:    saleChannels,
    };
  }

  private async getRecentBookings(query: any, user: AuthenticatedRequest['user']) {
    const { organization } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    const where: any = {
      organization_id: organization,
      is_deleted: false,
      ...(activeBuId ? { business_unit_id: activeBuId } : {}),
    };

    const recentRows = await prisma.booking_record.findMany({
      where,
      select: {
        reservation_id: true,
        customer_name: true,
        customer_phone: true,
        customer_id: true,
        business_unit_name: true,
        schedule_date: true,
        schedule_start: true,
        sale_channel_name: true,
        source: true,
        payment_status: true,
        total_price: true,
        booking_created_at: true,
      },
      orderBy: {
        booking_created_at: 'desc',
      },
      take: 5,
    });

    return recentRows.map(row => ({
      bookingRef: row.reservation_id,
      customer: row.customer_name ?? '-',
      customerId: maskCustomerId(row.customer_phone, row.customer_id),
      attraction: row.business_unit_name ?? '-',
      visitDate: formatDate(row.schedule_date),
      slot: formatTime(row.schedule_start),
      channel: row.sale_channel_name ?? row.source ?? '-',
      status: toTitleCase(row.payment_status),
      amount: Number(row.total_price ?? 0),
    }));
  }

  private async getActiveShifts(query: any, user: AuthenticatedRequest['user']) {
    const { organization } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    const sessions = await prisma.pos_session.findMany({
      where: {
        organization_id: organization,
        is_active: true,
        is_deleted: false,
        ...(activeBuId ? { business_unit_id: activeBuId } : {}),
      },
      select: {
        id: true,
        user_id: true,
        terminal_id: true,
        start_time: true,
        user: {
          select: {
            first_name: true,
            last_name: true,
            role: {
              select: {
                name: true,
              },
            },
          },
        },
        terminal: {
          select: {
            name: true,
          },
        },
        business_unit: {
          select: {
            name: true,
          },
        },
        location: {
          select: {
            name: true,
          },
        },
        sub_location: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        start_time: 'desc',
      },
      take: 5,
    });

    const shifts = await Promise.all(
      sessions.map(async session => {
        const txWhere: any = {
          user_id: session.user_id,
          is_deleted: false,
          payment_status: 'PAID',
          payment_date: {
            gte: session.start_time,
            lte: new Date(),
          },
          ...(session.terminal_id ? { terminal_id: session.terminal_id } : {}),
        };

        const [transactions, amountProcessed] = await Promise.all([
          prisma.transaction_master.count({ where: txWhere }),
          prisma.transaction_master.aggregate({
            where: txWhere,
            _sum: {
              grand_total: true,
            },
          }),
        ]);

        const fullName = `${session.user.first_name ?? ''} ${session.user.last_name ?? ''}`.trim();
        const locationLabel = [
          session.location?.name,
          session.sub_location?.name,
        ]
          .filter(Boolean)
          .join(' / ');

        return {
          user: fullName || '-',
          role: session.user.role?.name ?? '-',
          location: locationLabel || '-',
          terminal: session.terminal?.name ?? '-',
          shiftOpenedAt: formatTime(session.start_time),
          transactions,
          amountProcessed: Number(amountProcessed._sum.grand_total ?? 0),
        };
      }),
    );

    return shifts;
  }

  private async getTerminalData(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit, location, sub_location } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;
    const businessUnitId = query.business_unit_id ? Number(query.business_unit_id) : activeBuId;
    const locationId = query.location_id ? Number(query.location_id) : null;
    const subLocationId = query.sub_location_id ? Number(query.sub_location_id) : null;

    const terminals = await prisma.terminal.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        ...(businessUnitId ? { business_unit_id: businessUnitId } : {}),
        ...(!businessUnitId && business_unit?.length ? { business_unit_id: { in: business_unit } } : {}),
        ...(locationId ? { location_id: locationId } : {}),
        ...(!locationId && location?.length ? { location_id: { in: location } } : {}),
        ...(subLocationId ? { sub_location_id: subLocationId } : {}),
        ...(!subLocationId && sub_location?.length ? { sub_location_id: { in: sub_location } } : {}),
      },
      select: {
        id: true,
        name: true,
        is_alive_at: true,
      },
      orderBy: {
        is_alive_at: 'desc',
      },
      take: 5,
    });

    const activeSessions = await prisma.pos_session.findMany({
      where: {
        organization_id: organization,
        is_deleted: false,
        is_active: true,
        terminal_id: {
          in: terminals.map(terminal => terminal.id).filter((id): id is number => typeof id === 'number'),
        },
      },
      select: {
        terminal_id: true,
      },
    });

    const activeTerminalIds = new Set(
      activeSessions
        .map(session => session.terminal_id)
        .filter((terminalId): terminalId is number => typeof terminalId === 'number'),
    );

    return terminals.map(terminal => {
      const lastSync = terminal.is_alive_at;

      return {
        terminal: terminal.name,
        status: activeTerminalIds.has(terminal.id),
        lastSync: formatRelativeTime(lastSync),
      };
    });
  }

  private async getBookingsRevenueOverTime(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - 6); // last 7 days including today
    startDate.setHours(0, 0, 0, 0);

    const where: any = {
      organization_id: organization,
      is_deleted: false,
      booking_status: 'CONVERTED',
      booking_created_at: { gte: startDate },
      ...(activeBuId ? { product_business_unit_id: activeBuId } : {}),
      ...(!activeBuId && business_unit?.length ? { product_business_unit_id: { in: business_unit } } : {}),
    };

    const records = await prisma.booking_record.findMany({
      where,
      select: {
        booking_created_at: true,
        total_price: true,
      },
    });

    const daysOrder = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const result = daysOrder.map(d => ({ day: d, bookings: 0, revenue: 0 }));

    for (const r of records) {
      if (!r.booking_created_at) continue;
      const d = r.booking_created_at.getDay(); // 0 = Sun, 1 = Mon, ...
      const index = d === 0 ? 6 : d - 1; // map to MON..SUN index
      const slot = result[index];
      if (!slot) continue;
      slot.bookings += 1;
      slot.revenue += Number(r.total_price ?? 0);
    }

    return result;
  }

  private async getChannelSplitData(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    // Get all active sale channels
    const channels = await prisma.sale_channel.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const colors = ['#60A5FA', '#A78BFA', '#FBBF24', '#FCD34D', '#34D399', '#F87171', '#93C5FD', '#FB7185', '#84CC16'];

    const bookingWhere: any = {
      organization_id: organization,
      is_deleted: false,
      booking_status: 'CONVERTED',
      ...(activeBuId ? { product_business_unit_id: activeBuId } : {}),
      ...(!activeBuId && business_unit?.length ? { product_business_unit_id: { in: business_unit } } : {}),
    };

    const channelBookingCounts = await prisma.booking_record.groupBy({
      by: ['sale_channel_id'],
      where: bookingWhere,
      _count: true,
    });

    const channelCountMap = new Map<number | null, number>();
    channelBookingCounts.forEach(item => {
      channelCountMap.set(item.sale_channel_id, item._count);
    });

    return channels.map((channel, index) => ({
      name: channel.name,
      value: channelCountMap.get(channel.id) ?? 0,
      color: colors[index % colors.length],
    }));
  }

  private async getCustomerSegmentationData(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    const bookingWhere: any = {
      organization_id: organization,
      is_deleted: false,
      booking_status: 'CONVERTED',
      ...(activeBuId ? { product_business_unit_id: activeBuId } : {}),
      ...(!activeBuId && business_unit?.length ? { product_business_unit_id: { in: business_unit } } : {}),
    };

    // Group by ticket_class_name to segment customers
    const segmentCounts = await prisma.booking_record.groupBy({
      by: ['ticket_class_name'],
      where: bookingWhere,
      _count: true,
    });

    const colors = ['#60A5FA', '#A78BFA', '#FBBF24', '#3B82F6', '#34D399', '#F472B6', '#F59E0B'];

    return segmentCounts
      .map((segment, index) => ({
        name: segment.ticket_class_name || 'Unknown',
        value: segment._count,
        color: colors[index % colors.length],
      }))
      .sort((a, b) => b.value - a.value);
  }

  private async getRepeaterVisitsData(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    const bookingWhere: any = {
      organization_id: organization,
      is_deleted: false,
      booking_status: 'CONVERTED',
      customer_id: { not: null },
      ...(activeBuId ? { product_business_unit_id: activeBuId } : {}),
      ...(!activeBuId && business_unit?.length ? { product_business_unit_id: { in: business_unit } } : {}),
    };

    // Get all customer IDs and count their bookings
    const customerBookings = await prisma.booking_record.groupBy({
      by: ['customer_id'],
      where: bookingWhere,
      _count: true,
    });

    let returningCount = 0;
    let newCount = 0;

    customerBookings.forEach(cb => {
      if (cb._count > 1) {
        returningCount += 1;
      } else {
        newCount += 1;
      }
    });

    return [
      { name: 'Returning', value: returningCount },
      { name: 'New', value: newCount },
    ];
  }
  
  private async getKeyMetrics(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const thisWeekStart = new Date(today);
    thisWeekStart.setDate(thisWeekStart.getDate() - today.getDay());
    
    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    
    const lastWeekEnd = new Date(thisWeekStart);
    lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);

    const bookingWhere: any = {
      organization_id: organization,
      is_deleted: false,
      booking_status: 'CONVERTED',
      ...(activeBuId ? { product_business_unit_id: activeBuId } : {}),
      ...(!activeBuId && business_unit?.length ? { product_business_unit_id: { in: business_unit } } : {}),
    };

    /* ---------------- TOTAL BOOKINGS THIS WEEK & LAST WEEK ---------------- */
    const [totalBookingsThisWeek, totalBookingsLastWeek] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
        },
      }),
    ]);

    const totalBookingsChange = totalBookingsLastWeek > 0 
      ? (((totalBookingsThisWeek - totalBookingsLastWeek) / totalBookingsLastWeek) * 100).toFixed(1)
      : 0;

    /* ---------------- TOTAL REVENUE THIS WEEK & LAST WEEK ---------------- */
    const [revenueThisWeek, revenueLastWeek] = await Promise.all([
      prisma.booking_record.aggregate({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
        },
        _sum: { total_price: true },
      }),
      prisma.booking_record.aggregate({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
        },
        _sum: { total_price: true },
      }),
    ]);

    const totalRevenueThisWeek = Number(revenueThisWeek._sum.total_price ?? 0);
    const totalRevenueLastWeek = Number(revenueLastWeek._sum.total_price ?? 0);
    const revenueChange = totalRevenueLastWeek > 0 
      ? (((totalRevenueThisWeek - totalRevenueLastWeek) / totalRevenueLastWeek) * 100).toFixed(1)
      : 0;

    /* ---------------- AVERAGE TICKET PRICE THIS WEEK & LAST WEEK ---------------- */
    const avgPriceThisWeek = totalBookingsThisWeek > 0 ? totalRevenueThisWeek / totalBookingsThisWeek : 0;
    const avgPriceLastWeek = totalBookingsLastWeek > 0 ? totalRevenueLastWeek / totalBookingsLastWeek : 0;
    const avgPriceChange = avgPriceLastWeek > 0 
      ? (((avgPriceThisWeek - avgPriceLastWeek) / avgPriceLastWeek) * 100).toFixed(1)
      : 0;

    /* ---------------- OCCUPANCY / UTILIZATION THIS WEEK & LAST WEEK ---------------- */
    const [occupancyThisWeek, occupancyLastWeek] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
        },
      }),
    ]);

    // Occupancy percentage based on booking capacity
    const totalCapacityThisWeek = await prisma.screen_layout_capacity.aggregate({
      where: {
        is_deleted: false,
      },
      _sum: { capacity: true },
    });

    const occupancyPercThisWeek = totalCapacityThisWeek._sum.capacity 
      ? ((occupancyThisWeek / totalCapacityThisWeek._sum.capacity) * 100).toFixed(1)
      : '0.0';

    const occupancyPercLastWeek = totalCapacityThisWeek._sum.capacity
      ? ((occupancyLastWeek / totalCapacityThisWeek._sum.capacity) * 100).toFixed(1)
      : '0.0';

    const occupancyChange = (parseFloat(occupancyPercThisWeek) - parseFloat(occupancyPercLastWeek)).toFixed(1);

    /* ---------------- ACTIVE SHIFTS (CURRENTLY OPEN) ---------------- */
    const activeShifts = await prisma.pos_session.count({
      where: {
        organization_id: organization,
        is_deleted: false,
        is_active: true,
        ...(activeBuId ? { business_unit_id: activeBuId } : {}),
        ...(!activeBuId && business_unit?.length ? { business_unit_id: { in: business_unit } } : {}),
      },
    });

    /* ---------------- AGGREGATOR SHARE THIS WEEK & LAST WEEK ---------------- */
    const [aggregatorThisWeek, totalThisWeek] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
          sale_channel_name: { contains: 'aggregator', mode: 'insensitive' },
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
        },
      }),
    ]);

    const [aggregatorLastWeek, totalLastWeek] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
          sale_channel_name: { contains: 'aggregator', mode: 'insensitive' },
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
        },
      }),
    ]);

    const aggregatorShareThisWeek = totalThisWeek > 0 ? ((aggregatorThisWeek / totalThisWeek) * 100).toFixed(1) : '0.0';
    const aggregatorShareLastWeek = totalLastWeek > 0 ? ((aggregatorLastWeek / totalLastWeek) * 100).toFixed(1) : '0.0';
    const aggregatorChange = (parseFloat(aggregatorShareThisWeek) - parseFloat(aggregatorShareLastWeek)).toFixed(1);

    /* ---------------- SALES VELOCITY (LAST 60 MINS) & YESTERDAY COMPARISON ---------------- */
    const sixtyMinsAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const yesterdayStart = new Date(yesterday);
    yesterdayStart.setHours(0, 0, 0, 0);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(23, 59, 59, 999);

    const [velocityLast60Mins, velocityYesterday] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: sixtyMinsAgo },
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: yesterdayStart, lte: yesterdayEnd },
        },
      }),
    ]);

    const velocityChange = velocityYesterday > 0 
      ? (((velocityLast60Mins - (velocityYesterday / 24)) / (velocityYesterday / 24)) * 100).toFixed(1)
      : 0;

    /* ---------------- REFUND & CANCELLATION SUMMARY THIS WEEK & LAST WEEK ---------------- */
    const [refundsThisWeek, totalTransactionsThisWeek] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
          booking_status: 'REFUNDED',
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: thisWeekStart },
        },
      }),
    ]);

    const [refundsLastWeek, totalTransactionsLastWeek] = await Promise.all([
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
          booking_status: 'REFUNDED',
        },
      }),
      prisma.booking_record.count({
        where: {
          ...bookingWhere,
          booking_created_at: { gte: lastWeekStart, lte: lastWeekEnd },
        },
      }),
    ]);

    const refundRateThisWeek = totalTransactionsThisWeek > 0 ? ((refundsThisWeek / totalTransactionsThisWeek) * 100).toFixed(1) : '0.0';
    const refundRateLastWeek = totalTransactionsLastWeek > 0 ? ((refundsLastWeek / totalTransactionsLastWeek) * 100).toFixed(1) : '0.0';
    const refundChange = (parseFloat(refundRateThisWeek) - parseFloat(refundRateLastWeek)).toFixed(1);

    return {
      totalBookings: {
        value: totalBookingsThisWeek,
        change: totalBookingsChange,
        period: 'vs last week',
      },
      totalRevenue: {
        value: totalRevenueThisWeek,
        change: revenueChange,
        period: 'vs last week',
      },
      avgTicketPrice: {
        value: avgPriceThisWeek.toFixed(2),
        change: avgPriceChange,
        period: 'vs last week',
      },
      occupancy: {
        value: occupancyPercThisWeek,
        change: occupancyChange,
        period: 'vs last week',
      },
      activeShifts: {
        value: activeShifts,
        label: 'Currently open',
      },
      aggregatorShare: {
        value: aggregatorShareThisWeek,
        change: aggregatorChange,
        period: 'vs last week',
      },
      salesVelocity: {
        value: velocityLast60Mins,
        change: velocityChange,
        period: 'vs yesterday',
      },
      refundCancellationSummary: {
        value: refundRateThisWeek,
        change: refundChange,
        period: 'rate',
      },
    };
  }

  async getDashboardData(query: any, user: AuthenticatedRequest['user']) {
    const [currency, recentBookingsData, activeShiftsData, terminalData, keyMetrics, bookingsRevenueData, channelSplitData, customerSegmentationData, repeaterVisits] = await Promise.all([
      this.getOrganizationCurrency(user.data_scope.organization),
      this.getRecentBookings(query, user),
      this.getActiveShifts(query, user),
      this.getTerminalData(query, user),
      this.getKeyMetrics(query, user),
      this.getBookingsRevenueOverTime(query, user),
      this.getChannelSplitData(query, user),
      this.getCustomerSegmentationData(query, user),
      this.getRepeaterVisitsData(query, user),
    ]);

    return {
      recentBookingsData,
      activeShiftsData,
      terminalData,
      keyMetrics,
      bookingsRevenueData,
      channelSplitData,
      customerSegmentationData,
      repeaterVisits,
      currency,
    };
  }
}
