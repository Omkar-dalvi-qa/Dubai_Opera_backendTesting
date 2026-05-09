import { prisma } from '@/config/prisma';
import { ExternalRequest } from '@/middleware/externalAuth';
import { ScheduleService } from '@/modules/v1/pos/schedule/schedule.service';

const scheduleService = new ScheduleService();

export class SeatLayoutService {
  async getSeatLayoutPublic() {}

  async getSeatLayoutSocketPolicy(businessUnitId: number, saleChannelId: number | null) {}

  async getSeatPrice(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const data = req.body;

    const payload = {
      price_card_id: data.price_card_id,
      ticket_class_id: data.ticket_class_id,
    };

    const { settings } = req.distributor;
    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];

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
