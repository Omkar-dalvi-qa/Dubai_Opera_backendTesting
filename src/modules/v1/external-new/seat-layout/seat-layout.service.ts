import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import { ExternalRequest } from '@/middleware/externalAuth';
import { ScheduleService } from '@/modules/v1/pos/schedule/schedule.service';



const scheduleService = new ScheduleService();

export class SeatLayoutService {
  

  async getSeatLayoutPublicNew(

    _req: ExternalRequest,
    scheduleId: number,
  ): Promise<any> {
    const schedule = await prisma.schedule.findFirst({
      where: {
        id: scheduleId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        product_id: true,
        product: {
          select: {},
        },
      },
    });

    if (!schedule) {
      throw new AppError('Schedule not found', 404);
    }

    const eventConfigRecord = await prisma.event_config.findFirst({
      where: {
        schedule_id: scheduleId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        is_seat_booking_enabled: true,
        layout: {
          select: {
            chart_id: true,
          },
        },
      },
    });

    if (!eventConfigRecord) {
      throw new Error('Schedule no found');
    }

    if (!eventConfigRecord.is_seat_booking_enabled) {
      throw new Error('No seat layout available for this schedule');
    }

    const layoutChartId = String(eventConfigRecord.layout?.chart_id ?? '').trim();
    const eventConfigId = eventConfigRecord.id;

    const layoutRecord = await prisma.screen_layout.findFirst({
      where: {
        chart_id: layoutChartId,
        is_deleted: false,
        is_active: true,
      },
      include: {
        seats: {
          where: {
            is_deleted: false,
            is_active: true,
          },
        },
      },
    });

    if (!layoutRecord) {
      throw new AppError('Layout not found for this schedule', 404);
    }

    const geometry = await prisma.layout_geometry.findMany({
      where: {
        screen_layout_id: layoutRecord.id,
      },
      select: {
        id: true,
        type: true,
        geometry: true,
      },
    });

    const dataToSend = {
      layout_id: layoutRecord.id,
      chart_id: layoutChartId,
      schedule_id: scheduleId,
      event_config_id: eventConfigId,
      seats: layoutRecord.seats,
      geometry: geometry.map(g => ({
        type: g.type,
        geometry: g.geometry,
      })),
    };

    return dataToSend;
  }

  async getSeatPrice(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const data = req.body;

    const payload = {
      price_card_id: data.price_card_id,
      ticket_class_id: data.ticket_class_id,
    };

    // const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: payload.price_card_id,
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: {
        id: true,
      },
    });

    if (!priceCard) {
      throw new Error('Price card not found');
    }

    const ticketClassIds = Array.isArray(payload.ticket_class_id)
      ? payload.ticket_class_id
      : payload.ticket_class_id != null
        ? [payload.ticket_class_id]
        : [];

    const normalizedTicketClassIds = ticketClassIds
      .map((id: unknown) => Number(id))
      .filter((id: number) => Number.isFinite(id) && id > 0);

    const scheduleUser = {
      data_scope: {
        business_unit: allowedBusinessUnitIds
          .map(id => Number(id))
          .filter(id => Number.isFinite(id)),
      },
    } as any;

    const rows = await scheduleService.getSeatPriceRowsForPriceCard(
      scheduleUser,
      Number(payload.price_card_id),
      normalizedTicketClassIds,
    );

    return rows;
  }
}
