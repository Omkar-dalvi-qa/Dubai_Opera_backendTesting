import { prisma } from '../../../config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { BusinessUnitSettingKey } from '@prisma/client';
import { Prisma } from '@prisma/client';

/** Expected shape for setting_metadata when setting_key = SEAT_LAYOUT_SOCKET */
export type SeatLayoutSocketSettingMetadata = {
  sales_channels?: Array<{
    sale_channel_id: number;
    socket_enabled: boolean;
  }>;
};

function parseSeatLayoutSocketMeta(raw: unknown): SeatLayoutSocketSettingMetadata {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const o = raw as Record<string, unknown>;
  const list = o['sales_channels'];
  if (!Array.isArray(list)) {
    return {};
  }
  const sales_channels = list
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const r = row as Record<string, unknown>;
      const id = Number(r['sale_channel_id']);
      if (!Number.isFinite(id) || id <= 0) return null;
      return {
        sale_channel_id: id,
        socket_enabled: Boolean(r['socket_enabled']),
      };
    })
    .filter(Boolean) as SeatLayoutSocketSettingMetadata['sales_channels'];
  return { sales_channels: sales_channels ?? [] };
}

export class BusinessUnitSettingService {
  async listForBusinessUnit(businessUnitId: number) {
    const bu = await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false },
      select: { id: true },
    });
    if (!bu) {
      throw new AppError('Business unit not found', 404);
    }
    return prisma.business_unit_setting.findMany({
      where: { business_unit_id: businessUnitId, is_deleted: false },
      orderBy: { setting_key: 'asc' },
    });
  }

  async upsert(
    businessUnitId: number,
    key: BusinessUnitSettingKey,
    body: { setting_metadata?: unknown; is_active?: boolean },
  ) {
    const bu = await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false },
      select: { id: true },
    });
    if (!bu) {
      throw new AppError('Business unit not found', 404);
    }

    return prisma.business_unit_setting.upsert({
      where: {
        business_unit_id_setting_key: {
          business_unit_id: businessUnitId,
          setting_key: key,
        },
      },
      create: {
        business_unit_id: businessUnitId,
        setting_key: key,
        is_active: body.is_active ?? true,
        ...(body.setting_metadata !== undefined
          ? {
              setting_metadata:
                body.setting_metadata === null
                  ? Prisma.JsonNull
                  : (body.setting_metadata as Prisma.InputJsonValue),
            }
          : {}),
      },
      update: {
        ...(body.setting_metadata !== undefined
          ? {
              setting_metadata:
                body.setting_metadata === null
                  ? Prisma.JsonNull
                  : (body.setting_metadata as Prisma.InputJsonValue),
            }
          : {}),
        ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
      },
    });
  }

  /**
   * Seat layout Socket.IO is used only when the BU has an active SEAT_LAYOUT_SOCKET row
   * with a non-empty sales_channels list and a matching sale_channel_id with socket_enabled true.
   * Empty list or missing row → no socket (HTTP-only flow).
   */
  async isSeatLayoutSocketEnabledForSaleChannel(
    businessUnitId: number,
    saleChannelId: number | null | undefined,
  ): Promise<boolean> {
    if (saleChannelId == null || !Number.isFinite(Number(saleChannelId)) || Number(saleChannelId) <= 0) {
      return false;
    }
    const row = await prisma.business_unit_setting.findFirst({
      where: {
        business_unit_id: businessUnitId,
        setting_key: 'SEAT_LAYOUT_SOCKET',
        is_deleted: false,
        is_active: true,
      },
      select: { setting_metadata: true },
    });
    if (!row) {
      return false;
    }
    const meta = parseSeatLayoutSocketMeta(row.setting_metadata);
    const channels = meta.sales_channels ?? [];
    if (channels.length === 0) {
      return false;
    }
    const sid = Number(saleChannelId);
    const entry = channels.find((c) => c.sale_channel_id === sid);
    return Boolean(entry?.socket_enabled);
  }
}
