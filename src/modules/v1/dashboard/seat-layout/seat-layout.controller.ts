import { Request, Response, NextFunction } from 'express';
import { SeatLayoutService } from './seat-layout.service';
import { SbLayoutService } from './sb-layout.service';
import type { SaveSeatLayoutBody } from './seat-layout.types';
import type { SaveSbLayoutBody } from './sb-layout.types';

const seatLayoutService = new SeatLayoutService();
const sbLayoutService = new SbLayoutService();

function parseScheduleIdQuery(req: Request): number | undefined {
  const q = (req.query as { schedule_id?: string })['schedule_id'];
  if (q == null || String(q).trim() === '') return undefined;
  const n = Number(String(q).trim());
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function parseEventProductIdQuery(req: Request): number | undefined {
  const q = req.query as { event_id?: string; product_id?: string };
  const raw = q.event_id ?? q.product_id;
  if (raw == null || String(raw).trim() === '') return undefined;
  const n = Number(String(raw).trim());
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export class SeatLayoutController {
  async getSeatLayoutPublic(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const p = req.params as { layout_chart_id?: string; event_config_id?: string };
      const layoutChartId = String(p.layout_chart_id ?? '').trim();
      const eventConfigId = Number(p.event_config_id);
      const data = await seatLayoutService.getSeatLayoutPublic(layoutChartId, eventConfigId, null, null);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Surrogate-Control', 'no-store');
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async listLayoutsByBusinessUnit(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as { business_unit_id?: string; product_id?: string };
      const businessUnitId = Number(q.business_unit_id);
      const productIdRaw = q.product_id;
      const parsedProductId =
        productIdRaw != null && String(productIdRaw).trim() !== ''
          ? Number(String(productIdRaw).trim())
          : NaN;
      const productId =
        Number.isFinite(parsedProductId) && parsedProductId > 0
          ? parsedProductId
          : undefined;
      const data = await seatLayoutService.listLayoutsByBusinessUnit(
        businessUnitId,
        productId,
      );
      res.success(data, 'Screen layouts listed successfully');
    } catch (error) {
      next(error);
    }
  }

  async listLayoutsByScreen(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const screenId = Number(req.params['screenId']);
      const data = await seatLayoutService.listLayoutsByScreen(screenId);
      res.success(data, 'Seat layouts listed successfully');
    } catch (error) {
      next(error);
    }
  }

  async createLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const screenId = Number(req.params['screenId']);
      const body = req.body as {
        label?: string | null;
        product_id?: number | null;
      };
      const layout = await seatLayoutService.createLayout(
        screenId,
        body.label,
        body.product_id,
      );
      res.created(layout, 'Seat layout created successfully');
    } catch (error) {
      next(error);
    }
  }

  async setActiveLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const screenId = Number(req.params['screenId']);
      const layoutId = Number((req.body as { layout_id: number }).layout_id);
      const layout = await seatLayoutService.setActiveLayout(screenId, layoutId);
      res.success(layout, 'Active seat layout updated');
    } catch (error) {
      next(error);
    }
  }

  async applyLayoutToEventProduct(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const productId = Number(req.params['productId']);
      const layoutId = Number((req.body as { layout_id: number }).layout_id);
      const data = await seatLayoutService.applyLayoutToEventProduct(
        productId,
        layoutId,
      );
      res.success(data, 'Event default layout and schedules updated');
    } catch (error) {
      next(error);
    }
  }

  async listEventSchedulesForLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const data = await seatLayoutService.listEventSchedulesForLayout(layoutId);
      res.success(data, 'Event schedules for layout listed successfully');
    } catch (error) {
      next(error);
    }
  }

  async getEditorLayoutByLayoutId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const q = (req.query as { event_config_id?: string })['event_config_id'];
      const parsed = q != null && String(q).trim() !== '' ? Number(String(q).trim()) : NaN;
      const eventConfigId =
        Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
      const data = await seatLayoutService.getEditorLayoutByLayoutId(layoutId, eventConfigId);
      res.success(data, 'Seat layout loaded successfully');
    } catch (error) {
      next(error);
    }
  }

  async getWorldBoundsForLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const data = await seatLayoutService.getWorldBoundsForLayout(layoutId);
      res.success(data, 'Layout world bounds computed');
    } catch (error) {
      next(error);
    }
  }

  /** Public: resolve a shareable chart id to layout + screen. */
  async resolveByChartId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const chartId = String(req.params['chartId'] ?? '').trim();
      const data = await seatLayoutService.resolveByChartId(chartId);
      res.success(data, 'Chart resolved');
    } catch (error) {
      next(error);
    }
  }

  /** Legacy: editor payload for active/latest layout on a screen. */
  async getEditorLayoutByScreen(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const screenId = Number(req.params['screenId']);
      const data = await seatLayoutService.getEditorLayout(screenId);
      res.success(data, 'Seat layout loaded successfully');
    } catch (error) {
      next(error);
    }
  }

  async getPreviewLayoutByLayoutId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const data = await seatLayoutService.getPreviewLayoutByLayoutId(layoutId);
      res.success(data, 'Seat layout preview loaded successfully');
    } catch (error) {
      next(error);
    }
  }

  async getPreviewLayoutByScreen(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const screenId = Number(req.params['screenId']);
      const data = await seatLayoutService.getPreviewLayout(screenId);
      res.success(data, 'Seat layout preview loaded successfully');
    } catch (error) {
      next(error);
    }
  }

  async patchLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const label = (req.body as { label?: string | null })?.label;
      const layout = await seatLayoutService.updateLayoutLabel(layoutId, label);
      res.success(layout, 'Seat layout updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const data = await seatLayoutService.softDeleteLayout(layoutId);
      res.success(data, 'Seat layout deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async patchLayoutSeatStatuses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const body = req.body as {
        event_config_id?: number;
        seat_status_updates?: Record<string, string | null>;
      };
      const layout = await seatLayoutService.mergeLayoutSeatStatuses(
        layoutId,
        Number(body.event_config_id),
        body.seat_status_updates ?? {},
      );
      res.success(layout, 'Seat statuses updated');
    } catch (error) {
      next(error);
    }
  }

  async patchLayoutSeatTicketClasses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const body = req.body as {
        event_config_id?: number;
        seat_ticket_class_updates?: Record<string, number | null>;
      };
      const layout = await seatLayoutService.mergeLayoutSeatTicketClasses(
        layoutId,
        Number(body.event_config_id),
        body.seat_ticket_class_updates ?? {},
      );
      res.success(layout, 'Seat ticket classes updated');
    } catch (error) {
      next(error);
    }
  }

  async saveLayoutByLayoutId(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const body = req.body as SaveSeatLayoutBody;
      const layout = await seatLayoutService.saveLayoutByLayoutId(layoutId, body);
      res.success(layout, 'Seat layout saved successfully');
    } catch (error) {
      console.error("Error saving seat layout", (error as Error).message);
      next(error);
    }
  }

  async getSeatTypes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const screenId = Number(req.params['screenId']);
      const Records = await seatLayoutService.getSeatTypesForScreen(screenId);
      res.success({ Records }, 'Seat types fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /** Blocked seats for one schedule (`seats.schedule_id` + `status = BLOCKED`). */
  async getScheduleBlockedSeats(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const scheduleId = parseScheduleIdQuery(req);
      if (scheduleId == null) {
        res.success([], 'Schedule blocked seats fetched successfully');
        return;
      }
      const data = await sbLayoutService.getScheduleBlockedSeatsByLayoutId(
        layoutId,
        scheduleId,
      );
      res.success(data, 'Schedule blocked seats fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /** sbseat-layout editor — load seats + geometry from `seats` / `layout_geometry` tables. */
  async getSbLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const scheduleId = parseScheduleIdQuery(req);
      const eventProductId = parseEventProductIdQuery(req);
      const data = await sbLayoutService.getSbLayoutByLayoutId(
        layoutId,
        scheduleId,
        eventProductId,
      );
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /** sbseat-layout editor — persist to `seats` / `layout_geometry` (master or per schedule). */
  async saveSbLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const scheduleId = parseScheduleIdQuery(req);
      const eventProductId = parseEventProductIdQuery(req);
      const body = req.body as SaveSbLayoutBody;
      const data = await sbLayoutService.saveSbLayoutByLayoutId(
        layoutId,
        body,
        scheduleId ?? body.schedule_id ?? null,
        eventProductId,
      );
      res.success(data, 'Seat layout saved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeatTypesByLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const q = (req.query as { event_config_id?: string })['event_config_id'];
      const parsed = q != null && String(q).trim() !== '' ? Number(String(q).trim()) : NaN;
      const eventConfigId = Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
      const Records = await seatLayoutService.getSeatTypesForLayout(layoutId, eventConfigId);
      res.success({ Records }, 'Seat types fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /** Dev export: seat name, seat id, and zone name for a layout. */
  async exportLayoutSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const layoutId = Number(req.params['layoutId']);
      const seats = await sbLayoutService.exportSeatsByLayoutId(layoutId);
      res.success(seats, 'Layout seats exported successfully');
    } catch (error) {
      next(error);
    }
  }
}
