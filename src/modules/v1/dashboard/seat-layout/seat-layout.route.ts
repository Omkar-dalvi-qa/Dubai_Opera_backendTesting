import express from 'express';
import { SeatLayoutController } from './seat-layout.controller';
import {
  applyLayoutToEventProductBodySchema,
  createScreenLayoutBodySchema,
  patchScreenLayoutBodySchema,
  saveSeatLayoutBodySchema,
  screenLayoutsByBusinessUnitQuerySchema,
  seatLayoutChartIdParamsSchema,
  seatLayoutLayoutIdParamsSchema,
  seatLayoutProductIdParamsSchema,
  seatLayoutScreenIdParamsSchema,
  setActiveScreenLayoutBodySchema,
  getSeatLayoutPublicParamsSchema,
  patchLayoutSeatStatusesBodySchema,
  patchLayoutSeatTicketClassesBodySchema,
  seatLayoutSeatTypesQuerySchema,
  sbLayoutScheduleQuerySchema,
  sbLayoutScheduleRequiredQuerySchema,
  saveSbLayoutBodySchema,
} from './seat-layout.validator';
import { validateRequest } from '@/middleware/validateRequest';

const controller = new SeatLayoutController();

const router: express.Router = express.Router();

router.get(
  '/charts/:chartId/resolve',
  validateRequest({ params: seatLayoutChartIdParamsSchema }),
  controller.resolveByChartId.bind(controller),
);

// Public (no auth): return layout seats with seat_price for an event occurrence.
router.get(
  '/get-seat-layout/:layout_chart_id/:event_config_id',
  validateRequest({ params: getSeatLayoutPublicParamsSchema }),
  controller.getSeatLayoutPublic.bind(controller),
);

router.get(
  '/options/by-business-unit',
  validateRequest({ query: screenLayoutsByBusinessUnitQuerySchema }),
  controller.listLayoutsByBusinessUnit.bind(controller),
);

router.get(
  '/screens/:screenId/layouts',
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.listLayoutsByScreen.bind(controller),
);

router.post(
  '/screens/:screenId/layouts',
  validateRequest({
    params: seatLayoutScreenIdParamsSchema,
    body: createScreenLayoutBodySchema,
  }),
  controller.createLayout.bind(controller),
);

router.post(
  '/products/:productId/apply-event-layout',
  validateRequest({
    params: seatLayoutProductIdParamsSchema,
    body: applyLayoutToEventProductBodySchema,
  }),
  controller.applyLayoutToEventProduct.bind(controller),
);

router.patch(
  '/screens/:screenId/active-layout',
  validateRequest({
    params: seatLayoutScreenIdParamsSchema,
    body: setActiveScreenLayoutBodySchema,
  }),
  controller.setActiveLayout.bind(controller),
);

router.get(
  '/screens/:screenId/seat-types',
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.getSeatTypes.bind(controller),
);

router.get(
  '/screens/:screenId/preview',
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.getPreviewLayoutByScreen.bind(controller),
);

/** Legacy: active/latest layout as editor payload */
router.get(
  '/screens/:screenId',
  validateRequest({ params: seatLayoutScreenIdParamsSchema }),
  controller.getEditorLayoutByScreen.bind(controller),
);

// --- sbseat-layout editor (seats + layout_geometry tables) ---
router.get(
  '/sblayout/:layoutId/blocked-seats',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    query: sbLayoutScheduleRequiredQuerySchema,
  }),
  controller.getScheduleBlockedSeats.bind(controller),
);

router.get(
  '/sblayout/:layoutId',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    query: sbLayoutScheduleQuerySchema,
  }),
  controller.getSbLayout.bind(controller),
);

router.post(
  '/sblayout/:layoutId',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    query: sbLayoutScheduleQuerySchema,
    body: saveSbLayoutBodySchema,
  }),
  controller.saveSbLayout.bind(controller),
);

// --- Single layout by id (primary for editor) ---
router.patch(
  '/layouts/:layoutId',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: patchScreenLayoutBodySchema,
  }),
  controller.patchLayout.bind(controller),
);

router.delete(
  '/layouts/:layoutId',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
  }),
  controller.deleteLayout.bind(controller),
);

router.get(
  '/layouts/:layoutId/world-bounds',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getWorldBoundsForLayout.bind(controller),
);

router.get(
  '/public/layouts/:layoutId/world-bounds',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getWorldBoundsForLayout.bind(controller),
);

router.get(
  '/layouts/:layoutId/event-schedules',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.listEventSchedulesForLayout.bind(controller),
);

router.get(
  '/layouts/:layoutId/seat-types',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    query: seatLayoutSeatTypesQuerySchema,
  }),
  controller.getSeatTypesByLayout.bind(controller),
);

router.get(
  '/layouts/:layoutId/seats-export',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.exportLayoutSeats.bind(controller),
);

router.patch(
  '/layouts/:layoutId/seat-statuses',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: patchLayoutSeatStatusesBodySchema,
  }),
  controller.patchLayoutSeatStatuses.bind(controller),
);

router.patch(
  '/layouts/:layoutId/seat-ticket-classes',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: patchLayoutSeatTicketClassesBodySchema,
  }),
  controller.patchLayoutSeatTicketClasses.bind(controller),
);

router.get(
  '/layouts/:layoutId',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getEditorLayoutByLayoutId.bind(controller),
);

router.get(
  '/public/layouts/:layoutId',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getEditorLayoutByLayoutId.bind(controller),
);

router.get(
  '/layouts/:layoutId/preview',
  validateRequest({ params: seatLayoutLayoutIdParamsSchema }),
  controller.getPreviewLayoutByLayoutId.bind(controller),
);

router.put(
  '/layouts/:layoutId',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: saveSeatLayoutBodySchema,
  }),
  controller.saveLayoutByLayoutId.bind(controller),
);

router.post(
  '/layouts/:layoutId',
  validateRequest({
    params: seatLayoutLayoutIdParamsSchema,
    body: saveSeatLayoutBodySchema,
  }),
  controller.saveLayoutByLayoutId.bind(controller),
);

export default router;
