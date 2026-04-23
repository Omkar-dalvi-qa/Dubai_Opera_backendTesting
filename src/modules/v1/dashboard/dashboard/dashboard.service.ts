import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { formatDate, formatRelativeTime, formatTime, maskCustomerId, toTitleCase } from './dashboard.utils';

export class DashboardService {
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

    const activeBuId = query.active_bu_id ? Number(query.active_bu_id) : null;
    const businessUnitId = query.business_unit_id ? Number(query.business_unit_id) : activeBuId;
    const locationId = query.location_id ? Number(query.location_id) : null;
    const subLocationId = query.sub_location_id ? Number(query.sub_location_id) : null;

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
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const locationWhere: any = {
      is_deleted: false,
      is_active: true,
      ...(businessUnitId ? { business_unit_id: businessUnitId } : {}),
      ...(!businessUnitId && business_unit?.length ? { business_unit_id: { in: business_unit } } : {}),
      ...(location?.length ? { id: { in: location } } : {}),
    };

    const locations = await prisma.location.findMany({
      where: locationWhere,
      select: {
        id: true,
        name: true,
        business_unit_id: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const subLocationWhere: any = {
      is_deleted: false,
      is_active: true,
      ...(locationId ? { location_id: locationId } : {}),
      ...(businessUnitId && !locationId ? { location: { business_unit_id: businessUnitId } } : {}),
      ...(!businessUnitId && business_unit?.length ? { location: { business_unit_id: { in: business_unit } } } : {}),
      ...(sub_location?.length ? { id: { in: sub_location } } : {}),
    };

    const subLocations = await prisma.sub_location.findMany({
      where: subLocationWhere,
      select: {
        id: true,
        name: true,
        location_id: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const saleChannels = await this.getSaleChannelsForBusinessUnit(businessUnitId);

    return {
      active_bu_id: activeBuId,
      business_unit_id: businessUnitId,
      location_id: locationId,
      sub_location_id: subLocationId,
      business_units: businessUnits,
      locations,
      sub_locations: subLocations,
      sale_channels: saleChannels,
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
  
  async getDashboardData(query: any, user: AuthenticatedRequest['user']) {
    const [recentBookingsData, activeShiftsData, terminalData] = await Promise.all([
      this.getRecentBookings(query, user),
      this.getActiveShifts(query, user),
      this.getTerminalData(query, user),
    ]);

    return {
      recentBookingsData,
      activeShiftsData,
      terminalData,
    };
  }
}
