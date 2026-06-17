import { Router } from 'express';

import SessionRoute from './session/session.route';
import CommonRoute from './common/common.route';
import DenominationRoute from './denomination/denomination.route';
import ScheduleRoute from './schedule/schedule.route';
import ProductRoute from './product/product.route';
import BookingRoute from './booking/booking.route';
import VoucherPromotionRoute from './voucher-promotion/voucher-promotion.route';
import CustomerRoute from './customer/customer.route';
import TerminalRoute from './terminal/terminal.route';
import PrintEngineRoute from './print-engine/print-engine.route';
import AppRoute from './app/app.route';
import uploadRoutes from './upload/upload.route';
import CashCardRoute from '@/modules/v1/cashcard/cashcard.route';
import SeatLayoutRoute from './seat-layout/seat-layout.route';
import UpdateRoute from './update/update.route';
import PosReportRoute from './report/pos-report.route';
// import { requireActivePosSession } from '@/middleware/requireActivePosSession';

const router = Router();

router.use('/session', SessionRoute);
router.use('/denomination', DenominationRoute);
router.use('/terminal-apps', AppRoute);
router.use('/terminal', TerminalRoute);

// router.use(requireActivePosSession);

router.use('/common', CommonRoute);
router.use('/schedule', ScheduleRoute);
router.use('/product', ProductRoute);
router.use('/booking', BookingRoute);
router.use('/voucher-promotion', VoucherPromotionRoute);
router.use('/customer', CustomerRoute);
router.use('/print-engine', PrintEngineRoute);
router.use('/upload', uploadRoutes);
router.use('/cashcard', CashCardRoute);
router.use('/seat-layout', SeatLayoutRoute);
router.use('/update', UpdateRoute);
router.use('/reports', PosReportRoute);

export default router;
