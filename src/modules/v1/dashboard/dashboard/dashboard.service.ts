import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { formatDate, formatRelativeTime, formatTime, maskCustomerId, toTitleCase, getDateRange } from './dashboard.utils';
import { DashBoardQuery } from './dashboard.types';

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

  async getDashboardFiltersData(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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

  private async getRecentBookings(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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

  private async getActiveShifts(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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

  private async getTerminalData(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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

  private async getBookingsRevenueOverTime(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;

    /* ---------------- CURRENT WEEK: MON 00:00 → SUN 23:59 ---------------- */
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

    // days since last Monday (Sunday → 6 days back, Monday → 0 days back)
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const startDate = new Date(now);
    startDate.setDate(now.getDate() - daysSinceMonday);
    startDate.setHours(0, 0, 0, 0); // Monday 00:00:00

    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    endDate.setHours(23, 59, 59, 999); // Sunday 23:59:59

    const where: any = {
      organization_id: organization,
      is_deleted:      false,
      booking_status:  'CONVERTED',
      booking_created_at: {
        gte: startDate,
        lte: endDate,
      },
      ...(activeBuId
        ? { product_business_unit_id: activeBuId }
        : business_unit?.length
          ? { product_business_unit_id: { in: business_unit } }
          : {}),
    };

    const records = await prisma.booking_record.findMany({
      where,
      select: {
        booking_created_at: true,
        total_price:        true,
      },
    });

    const daysOrder = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const result = daysOrder.map(d => ({ day: d, bookings: 0, revenue: 0 }));

    for (const r of records) {
      if (!r.booking_created_at) continue;
      const d     = r.booking_created_at.getDay(); // 0 = Sun, 1 = Mon, ...
      const index = d === 0 ? 6 : d - 1;           // map to MON..SUN index
      const slot  = result[index];
      if (!slot) continue;
      slot.bookings += 1;
      slot.revenue  += Number(r.total_price ?? 0);
    }

    return result;
  }

  private async getChannelSplitData(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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

  private async getCustomerSegmentationData(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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

    // Step 1: Get all unique customer_ids from bookings
    const uniqueCustomers = await prisma.booking_record.findMany({
      where: bookingWhere,
      select: { customer_id: true },
      distinct: ['customer_id'],
    });

    const customerIds = uniqueCustomers
      .map((c) => c.customer_id)
      .filter((id): id is string => id != null && id.length > 0);

    if (customerIds.length === 0) {
      return [
        { name: 'Child (0–4)',     value: 0, color: '#60A5FA' },
        { name: 'Youth (5–17)',    value: 0, color: '#A78BFA' },
        { name: 'Adult (18–59)',   value: 0, color: '#34D399' },
        { name: 'Senior (60+)',    value: 0, color: '#FBBF24' },
      ];
    }

    // Step 2: Fetch dateOfBirth for those customers
    const customers = await prisma.customer.findMany({
      where: { id: { in: customerIds } },
      select: { id: true, dateOfBirth: true },
    });

    // Step 3: Calculate age and group into 4 buckets
    const today = new Date();

    const groups = { child: 0, youth: 0, adult: 0, senior: 0 };

    for (const customer of customers) {
      if (!customer.dateOfBirth) continue;

      const dateOfBirth = new Date(customer.dateOfBirth);
      let age = today.getFullYear() - dateOfBirth.getFullYear();
      const monthDiff = today.getMonth() - dateOfBirth.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dateOfBirth.getDate())) {
        age--; // birthday hasn't occurred yet this year
      }

      if (age < 5)        groups.child++;
      else if (age < 18)  groups.youth++;
      else if (age < 60)  groups.adult++;
      else                groups.senior++;
    }

    return [
      { name: 'Child (0–4)',   value: groups.child,  color: '#60A5FA' },
      { name: 'Youth (5–17)',  value: groups.youth,  color: '#A78BFA' },
      { name: 'Adult (18–59)', value: groups.adult,  color: '#34D399' },
      { name: 'Senior (60+)',  value: groups.senior, color: '#FBBF24' },
    ];
  }

  private async getTicketClassBreakdownData(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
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
  
  private async getKeyMetrics(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to an organization');
    }
    
    const now = new Date();

    const activeBuId     = query.active_bu_id      ? Number(query.active_bu_id)      : null;
    const businessUnitId = query.business_unit_id  ? Number(query.business_unit_id)  : activeBuId;
    const locationId     = query.location_id       ? Number(query.location_id)       : null;
    const sublocationId  = query.sub_location_id   ? Number(query.sub_location_id)   : null;
    const saleChannelId  = query.sale_channel_id   ? Number(query.sale_channel_id)   : null;

    /* ── DATE RANGE ── */
    const {
      startDate,
      endDate,
      comparisonStartDate,
      comparisonEndDate,
      comparisonLabel,
    } = getDateRange(query.date_range ?? 'this_week', query.min_date, query.max_date);

    /* ── BASE WHERE ── */
    const bookingWhere: any = {
      organization_id: organization,
      is_deleted:      false,
      booking_status:  'CONVERTED',
      ...(businessUnitId ? { business_unit_id: businessUnitId } : {}),
      ...(locationId     ? { location_id: locationId }         : {}),
      ...(sublocationId  ? { sub_location_id: sublocationId }  : {}),
      ...(saleChannelId  ? { sale_channel_id: saleChannelId }  : {}),
      ...(!activeBuId && business_unit?.length ? { business_unit_id: { in: business_unit } } : {}),
    };

    const currentPeriodWhere  = { ...bookingWhere, booking_created_at: { gte: startDate,           lte: endDate           } };
    const previousPeriodWhere = { ...bookingWhere, booking_created_at: { gte: comparisonStartDate, lte: comparisonEndDate } };

    /* ── helper: safe % change ── */
    const pctChange = (current: number, previous: number): string => {
      if (previous === 0 && current === 0) return '0.0';
      if (previous === 0) return '100.0';
      return (((current - previous) / previous) * 100).toFixed(1);
    };

    /* ────────────────────────────────────────────
      1. TOTAL BOOKINGS
    ──────────────────────────────────────────── */
    const [totalBookings, totalBookingsPrev] = await Promise.all([
      prisma.booking_record.count({ where: currentPeriodWhere }),
      prisma.booking_record.count({ where: previousPeriodWhere }),
    ]);

    /* ────────────────────────────────────────────
      2. TOTAL REVENUE
    ──────────────────────────────────────────── */
    const [revenueAgg, revenueAggPrev] = await Promise.all([
      prisma.booking_record.aggregate({ where: currentPeriodWhere,  _sum: { total_price: true } }),
      prisma.booking_record.aggregate({ where: previousPeriodWhere, _sum: { total_price: true } }),
    ]);

    const totalRevenue     = Number(revenueAgg._sum.total_price     ?? 0);
    const totalRevenuePrev = Number(revenueAggPrev._sum.total_price ?? 0);

    /* ────────────────────────────────────────────
      3. AVERAGE TICKET PRICE
    ──────────────────────────────────────────── */
    const avgPrice     = totalBookings     > 0 ? totalRevenue     / totalBookings     : 0;
    const avgPricePrev = totalBookingsPrev > 0 ? totalRevenuePrev / totalBookingsPrev : 0;

    /* ────────────────────────────────────────────
      4. OCCUPANCY
    ──────────────────────────────────────────── */
    const [occupancyCurrent, occupancyPrev, totalCapacityAgg] = await Promise.all([
      prisma.booking_record.count({ where: currentPeriodWhere }),
      prisma.booking_record.count({ where: previousPeriodWhere }),
      prisma.screen_layout_capacity.aggregate({
        where: { is_deleted: false },
        _sum:  { capacity: true },
      }),
    ]);

    const totalCapacity      = Number(totalCapacityAgg._sum.capacity ?? 0);
    const occupancyPct       = Number(totalCapacity > 0 ? ((occupancyCurrent / totalCapacity) * 100).toFixed(1) : '0.0');
    const occupancyPctPrev   = Number(totalCapacity > 0 ? ((occupancyPrev    / totalCapacity) * 100).toFixed(1) : '0.0');
    const occupancyChange    = pctChange(occupancyPct, occupancyPctPrev);

    /* ────────────────────────────────────────────
      5. ACTIVE SHIFTS
    ──────────────────────────────────────────── */
    const activeShifts = await prisma.pos_session.count({
      where: {
        organization_id: organization,
        is_deleted:      false,
        is_active:       true,
        ...(activeBuId ? { business_unit_id: activeBuId } : {}),
        ...(!activeBuId && business_unit?.length ? { business_unit_id: { in: business_unit } } : {}),
      },
    });

    /* ────────────────────────────────────────────
      6. AGGREGATOR SHARE
    ──────────────────────────────────────────── */
    const aggregatorWhere        = { source: 'EXTERNAL' };

    const [aggregatorCurrent, aggregatorPrev] = await Promise.all([
      prisma.booking_record.count({ where: { ...currentPeriodWhere,  ...aggregatorWhere } }),
      prisma.booking_record.count({ where: { ...previousPeriodWhere, ...aggregatorWhere } }),
    ]);

    const aggregatorShareCurrent = Number(totalBookings     > 0 ? ((aggregatorCurrent / totalBookings)     * 100).toFixed(1) : '0.0');
    const aggregatorSharePrev    = Number(totalBookingsPrev > 0 ? ((aggregatorPrev    / totalBookingsPrev) * 100).toFixed(1) : '0.0');
    const aggregatorChange       = pctChange(aggregatorShareCurrent, aggregatorSharePrev);

    /* ────────────────────────────────────────────
      7. SALES VELOCITY (last 60 mins vs same hour yesterday)
    ──────────────────────────────────────────── */
    const sixtyMinsAgo        = new Date(now.getTime() - 60 * 60 * 1000);
    const yesterdaySameHrStart = new Date(sixtyMinsAgo);
    yesterdaySameHrStart.setDate(yesterdaySameHrStart.getDate() - 1);
    const yesterdaySameHrEnd   = new Date(now);
    yesterdaySameHrEnd.setDate(yesterdaySameHrEnd.getDate() - 1);

    const [velocityCurrent, velocityPrev] = await Promise.all([
      prisma.booking_record.count({
        where: { ...bookingWhere, booking_created_at: { gte: sixtyMinsAgo,         lte: now                  } },
      }),
      prisma.booking_record.count({
        where: { ...bookingWhere, booking_created_at: { gte: yesterdaySameHrStart, lte: yesterdaySameHrEnd   } },
      }),
    ]);

    /* ────────────────────────────────────────────
      8. REFUND RATE
    ──────────────────────────────────────────── */
    const refundWhere = { payment_status: 'VOID' as const };

    const refundBaseWhere        = { ...bookingWhere, booking_status: 'CANCELLED' };
    const currentRefundBaseWhere = { ...refundBaseWhere, booking_created_at: { gte: startDate,           lte: endDate           } };
    const previousRefundBaseWhere= { ...refundBaseWhere, booking_created_at: { gte: comparisonStartDate, lte: comparisonEndDate } };

    const [refundsCurrent, refundsPrev] = await Promise.all([
      prisma.booking_record.count({ where: { ...currentRefundBaseWhere,  ...refundWhere } }),
      prisma.booking_record.count({ where: { ...previousRefundBaseWhere, ...refundWhere } })
    ]);

    const refundRateCurrent = Number(totalBookings > 0 ? ((refundsCurrent / totalBookings) * 100).toFixed(1) : '0.0');
    const refundRatePrev    = Number(totalBookingsPrev > 0 ? ((refundsPrev    / totalBookingsPrev)    * 100).toFixed(1) : '0.0');
    const refundChange      = pctChange(refundRateCurrent, refundRatePrev);

    /* ────────────────────────────────────────────
      RESPONSE
    ──────────────────────────────────────────── */
    return {
      totalBookings: {
        value:  totalBookings,
        change: pctChange(totalBookings, totalBookingsPrev),
        period: comparisonLabel,
      },
      totalRevenue: {
        value:  totalRevenue,
        change: pctChange(totalRevenue, totalRevenuePrev),
        period: comparisonLabel,
      },
      avgTicketPrice: {
        value:  Number(avgPrice.toFixed(2)),
        change: pctChange(avgPrice, avgPricePrev),
        period: comparisonLabel,
      },
      occupancy: {
        value:  Number(occupancyPct),
        change: occupancyChange,
        period: comparisonLabel,
      },
      activeShifts: {
        value: Number(activeShifts),
        label: 'Currently open',
      },
      aggregatorShare: {
        value:  Number(aggregatorShareCurrent),
        change: aggregatorChange,
        period: comparisonLabel,
      },
      salesVelocity: {
        value:  Number(velocityCurrent),
        change: pctChange(velocityCurrent, velocityPrev),
        period: 'vs same hour yesterday',
      },
      refundRate: {
        value:  refundRateCurrent,
        change: refundChange,
        period: comparisonLabel,
      },
    };
  }

  async getDashboardData(query: DashBoardQuery, user: AuthenticatedRequest['user']) {
    const [currency, recentBookingsData, activeShiftsData, terminalData, keyMetrics, bookingsRevenueData, channelSplitData, customerSegmentationData, ticketClassBreakdownData] = await Promise.all([
      this.getOrganizationCurrency(user.data_scope.organization),
      this.getRecentBookings(query, user),
      this.getActiveShifts(query, user),
      this.getTerminalData(query, user),
      this.getKeyMetrics(query, user),
      this.getBookingsRevenueOverTime(query, user),
      this.getChannelSplitData(query, user),
      this.getCustomerSegmentationData(query, user),
      this.getTicketClassBreakdownData(query, user),
    ]);

    return {
      recentBookingsData,
      activeShiftsData,
      terminalData,
      keyMetrics,
      bookingsRevenueData,
      channelSplitData,
      customerSegmentationData,
      ticketClassBreakdownData,
      currency,
    };
  }
}
