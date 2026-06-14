import { Router } from 'express';
import { ExternalController } from './external.controller';
import { verifyExternalAccessKey } from '@/middleware/externalAuth';
import { verifyExternalOrganiserToken } from '@/middleware/externalOrganiserAuth';
import { validateRequest } from '@/middleware/validateRequest';
import {
  getCashCardProductsQuerySchema,
  getCashCardsByUserQuerySchema,
  removeGiftCardBodySchema,
  verifyCashCardPinExternalBodySchema,
} from '@/modules/v1/cashcard/cashcard.validator';
import { getSeatLayoutPublicParamsSchema } from '@/modules/v1/dashboard/seat-layout/seat-layout.validator';
import {
  getCoursesQuerySchema as externalGetCoursesQuerySchema,
  courseIdParamsSchema as externalCourseIdParamsSchema,
} from '@/modules/v1/course/course.validator';
import {
  getProductsQuerySchema,
  businessUnitIdParamsSchema,
  seatLayoutSocketPolicyParamsSchema,
  seatLayoutSocketPolicyQuerySchema,
  getAllSchedulesQuerySchema,
  getBusinessUnitsQuerySchema,
  scheduleDateProductIdParamsSchema,
  productSlugParamsSchema,
  transactionIdParamsSchema,
  reservationIdParamsSchema,
  productIdParamsSchema,
  externalReserveBodySchema,
  externalCashCardReserveBodySchema,
  externalEmaarCustomerBodySchema,
  externalEmaarIdentityQuerySchema,
  externalBookBodySchema,
  getPosProductsQuerySchema,
  getTimeSlotsQuerySchema,
  getEventsQuerySchema,
  searchExternalEventsQuerySchema,
  getEventsByProductIdsQuerySchema,
  getSeriesBySlugQuerySchema,
  eventSlugParamsSchema,
  getEventBySlugQuerySchema,
  getEventBySlugBodySchema,
  getEventSeasonListQuerySchema,
  getEventSeriesListQuerySchema,
  getEventScreensQuerySchema,
  getEventSeatPriceBodySchema,
  createEventReservationBodySchema,
  bookingDetailsByTransactionIdParamsSchema,
  redeemBookingBodySchema,
  eventReservationAddonsParamsSchema,
  externalCreateEventTransactionBodySchema,
  loginOrganiserBodySchema,
  organiserAnalyticsEventIdParamsSchema,
  getOrganiserAnalyticsEventByIdQuerySchema,
  getOrganiserEventsQuerySchema,
  getOrganiserEventDetailByIdQuerySchema,
  organiserEventDetailIdParamsSchema,
  getEventListForBlogCMSQuerySchema,
  getEventCategoriesQuerySchema,
  externalApplyOfferBodySchema,
  externalRemoveVoucherBodySchema,
  externalPostCheckoutAddonsReserveBodySchema,
  externalPostCheckoutAddonsCheckoutBodySchema,
  // upgPaymentParamsSchema,
  // upgPaymentBodySchema,
} from './external.validator';

const externalController = new ExternalController();

const router = Router();
//✅
// Seat Layout Routes
router.get(
  '/seat-layout/get-seat-layout/:layout_chart_id/:event_config_id',
  validateRequest({ params: getSeatLayoutPublicParamsSchema }),
  (externalController as any).getSeatLayoutPublic.bind(externalController),
);
//✅
router.get(
  '/business-units/:business_unit_id/seat-layout-socket-policy',
  validateRequest({
    params: seatLayoutSocketPolicyParamsSchema,
    query: seatLayoutSocketPolicyQuerySchema,
  }),
  (externalController as any).getSeatLayoutSocketPolicy.bind(externalController),
);

// All external API routes require external access key authentication
router.use(verifyExternalAccessKey);

// Get all business units accessible to the distributor
router.get(
  '/business-units',
  validateRequest({
    query: getBusinessUnitsQuerySchema,
  }),
  externalController.getBusinessUnits.bind(externalController),
);

router.get('/payment-modes', externalController.getPaymentModes.bind(externalController));

// Get all products accessible to the distributor
router.get(
  '/products',
  validateRequest({
    query: getProductsQuerySchema,
  }),
  externalController.getProducts.bind(externalController),
);

// Get products by business unit
router.get(
  '/products/business-unit/:business_unit_id',
  validateRequest({
    params: businessUnitIdParamsSchema,
  }),
  externalController.getProductsByBusinessUnit.bind(externalController),
);

router.get(
  '/products/:slug/schedules',
  validateRequest({
    params: productSlugParamsSchema,
  }),
  externalController.getProductScheduleBySlug.bind(externalController),
);

// Get all schedules accessible to the distributor
router.get(
  '/schedules',
  validateRequest({
    query: getAllSchedulesQuerySchema,
  }),
  externalController.getAllSchedules.bind(externalController),
);

// Get detailed schedule by date and product id
router.get(
  '/schedules/date/:date/product/:product_id',
  validateRequest({
    params: scheduleDateProductIdParamsSchema,
  }),
  externalController.getScheduleByDateProductId.bind(externalController),
);

// Create / update reservation via external API (wraps POS upsertReservation)
router.post(
  '/reserve',
  validateRequest({
    body: externalReserveBodySchema,
  }),
  externalController.reserve.bind(externalController),
);

// Create booking / transaction via external API (wraps POS createTransaction)
router.post(
  '/book',
  validateRequest({
    body: externalBookBodySchema,
  }),
  externalController.book.bind(externalController),
);

router.get(
  '/reservations/release/:reservation_id',
  validateRequest({
    params: reservationIdParamsSchema,
  }),
  externalController.releaseReservationSeats.bind(externalController),
);

// Get booking details via external API (wraps POS getBookingDetails)
router.get(
  '/book/:transaction_id',
  validateRequest({
    params: transactionIdParamsSchema,
  }),
  externalController.getBookingDetails.bind(externalController),
);
// Post-checkout add-ons for a paid booking (must be registered before /book/:transaction_id/addons if nested)
router.get(
  '/book/:transaction_id/addons',
  validateRequest({
    params: transactionIdParamsSchema,
  }),
  externalController.getAddonsByTransactionId.bind(externalController),
);
router.post(
  '/book/:transaction_id/addons/reserve',
  validateRequest({
    params: transactionIdParamsSchema,
    body: externalPostCheckoutAddonsReserveBodySchema,
  }),
  externalController.reservePostCheckoutAddons.bind(externalController),
);
router.post(
  '/book/:transaction_id/addons/checkout',
  validateRequest({
    params: transactionIdParamsSchema,
    body: externalPostCheckoutAddonsCheckoutBodySchema,
  }),
  externalController.checkoutPostCheckoutAddons.bind(externalController),
);
//✅
router.get(
  '/ticket-pdf/:transaction_id',
  validateRequest({
    params: transactionIdParamsSchema,
  }),
  externalController.getTicketPdf.bind(externalController),
);
//✅
router.get(
  '/events/reservation/:reservation_id',
  validateRequest({
    params: reservationIdParamsSchema,
  }),
  externalController.getReservationDetails.bind(externalController),
);
//✅
// Get addons for a reservation via external API (wraps POS getAddons)
router.get(
  '/addons/:reservation_id',
  validateRequest({
    params: reservationIdParamsSchema,
  }),
  externalController.getAddons.bind(externalController),
);
//✅
// Get addons for a product via external API
router.get(
  '/addons/product/:product_id',
  validateRequest({
    params: productIdParamsSchema,
  }),
  externalController.getAddonsByProductId.bind(externalController),
);

// Course Routes
router.get(
  '/courses',
  validateRequest({
    query: externalGetCoursesQuerySchema,
  }),
  externalController.getCourses.bind(externalController),
);

router.get(
  '/courses/:courseId',
  validateRequest({
    params: externalCourseIdParamsSchema,
  }),
  externalController.getCourseById.bind(externalController),
);

router.get(
  '/pos/products',
  validateRequest({
    query: getPosProductsQuerySchema,
  }),
  externalController.getPosProducts.bind(externalController),
);

router.get(
  '/pos/schedule/time-slots',
  validateRequest({
    query: getTimeSlotsQuerySchema,
  }),
  externalController.getTimeSlots.bind(externalController),
);

//----------------------------------
// Event Routes
//----------------------------------
//✅
router.get(
  '/events/search',
  validateRequest({
    query: searchExternalEventsQuerySchema,
  }),
  externalController.searchEvents.bind(externalController),
);

//✅
router.get(
  '/events',
  validateRequest({
    query: getEventsQuerySchema,
  }),
  externalController.getEvents.bind(externalController),
);

//✅
router.get(
  '/events/by-event-ids',
  validateRequest({
    query: getEventsByProductIdsQuerySchema,
  }),
  externalController.getEventsByProductIds.bind(externalController),
);

//✅
router.get(
  '/events/series/:slug',
  validateRequest({
    params: eventSlugParamsSchema,
    query: getSeriesBySlugQuerySchema,
  }),
  externalController.getSeriesBySlug.bind(externalController),
);
//✅
router.get(
  '/events/seasons',
  validateRequest({
    query: getEventSeasonListQuerySchema,
  }),
  externalController.getEventSeasonList.bind(externalController),
);
//✅
router.get(
  '/events/event-series',
  validateRequest({
    query: getEventSeriesListQuerySchema,
  }),
  externalController.getEventSeriesList.bind(externalController),
);
//✅
router.get(
  '/events/categories',
  validateRequest({
    query: getEventCategoriesQuerySchema,
  }),
  externalController.getEventCategories.bind(externalController),
);
//✅
router.get(
  '/events/screens',
  validateRequest({
    query: getEventScreensQuerySchema,
  }),
  externalController.getEventScreens.bind(externalController),
);
//✅
router.post(
  '/events/seat-price',
  validateRequest({
    body: getEventSeatPriceBodySchema,
  }),
  externalController.getEventSeatPrice.bind(externalController),
);
//✅
router.post(
  '/events/validate-apply-offer',
  validateRequest({
    body: externalApplyOfferBodySchema,
  }),
  externalController.validateApplyOffer.bind(externalController),
);
//✅
router.post(
  '/events/apply-offer',
  validateRequest({
    body: externalApplyOfferBodySchema,
  }),
  externalController.applyOffer.bind(externalController),
);
//✅
router.post(
  '/events/remove-voucher',
  validateRequest({
    body: externalRemoveVoucherBodySchema,
  }),
  externalController.removeVoucher.bind(externalController),
);
//✅
router.post(
  '/events/reservation',
  validateRequest({
    body: createEventReservationBodySchema,
  }),
  externalController.createEventReservation.bind(externalController),
);
//✅
// Complete checkout for an event cart reservation (wraps POS createTransaction; same body as POST /external/book)
router.post(
  '/events/reservation/transaction',
  validateRequest({
    body: externalCreateEventTransactionBodySchema,
  }),
  externalController.createEventTransaction.bind(externalController),
);
//✅
// Add-ons for an event cart reservation (same payload as POS getAddons; must be before /events/:slug)
router.get(
  '/events/reservation/:reservation_id/addons',
  validateRequest({
    params: eventReservationAddonsParamsSchema,
  }),
  externalController.getEventReservationAddons.bind(externalController),
);
//✅
router.get(
  '/events/booking/:transaction_id',
  validateRequest({
    params: transactionIdParamsSchema,
  }),
  externalController.getEventBookingDetails.bind(externalController),
);
router.get(
  '/events/booking/:transaction_id/addons',
  validateRequest({
    params: transactionIdParamsSchema,
  }),
  externalController.getAddonsByTransactionId.bind(externalController),
);
router.post(
  '/events/booking/:transaction_id/addons/reserve',
  validateRequest({
    params: transactionIdParamsSchema,
    body: externalPostCheckoutAddonsReserveBodySchema,
  }),
  externalController.reservePostCheckoutAddons.bind(externalController),
);
router.post(
  '/events/booking/:transaction_id/addons/checkout',
  validateRequest({
    params: transactionIdParamsSchema,
    body: externalPostCheckoutAddonsCheckoutBodySchema,
  }),
  externalController.checkoutPostCheckoutAddons.bind(externalController),
);
//✅
router.post(
  '/events/:slug',
  validateRequest({
    params: eventSlugParamsSchema,
    query: getEventBySlugQuerySchema,
    body: getEventBySlugBodySchema,
  }),
  externalController.getEventBySlug.bind(externalController),
);

router.get(
  '/events/booking/:transaction_id/entity/:entity_type/:entity_id',
  validateRequest({
    params: bookingDetailsByTransactionIdParamsSchema,
  }),
  externalController.getBookingDetailsByTransactionId.bind(externalController),
);
//✅
router.post(
  '/events/booking/redeem',
  validateRequest({
    body: redeemBookingBodySchema,
  }),
  externalController.redeemBooking.bind(externalController),
);
//✅
// Organiser Routes
router.post(
  '/organisers/login',
  validateRequest({
    body: loginOrganiserBodySchema,
  }),
  externalController.loginOrganiser.bind(externalController),
);
//✅
router.get(
  '/organisers/events',
  verifyExternalOrganiserToken,
  validateRequest({
    query: getOrganiserEventsQuerySchema,
  }),
  externalController.getOrganiserEvents.bind(externalController),
);
//✅
router.get(
  '/organisers/analytics/:event_id',
  verifyExternalOrganiserToken,
  validateRequest({
    params: organiserAnalyticsEventIdParamsSchema,
    query: getOrganiserAnalyticsEventByIdQuerySchema,
  }),
  externalController.getOrganiserAnalyticsEventById.bind(externalController),
);

router.get(
  '/organisers/event-detail/:event_id',
  verifyExternalOrganiserToken,
  validateRequest({
    params: organiserEventDetailIdParamsSchema,
    query: getOrganiserEventDetailByIdQuerySchema,
  }),
  externalController.getOrganiserEventDetailById.bind(externalController),
);
//✅
// Blog CMS Routes
router.get(
  '/blog-cms/events',
  validateRequest({
    query: getEventListForBlogCMSQuerySchema,
  }),
  externalController.getEventListForBlogCMS.bind(externalController),
);
//✅
// Payment Routes
router.post(
  '/events/upg-payment/:reservation_id',
  externalController.upgPayment.bind(externalController),
);

// Gift Card Routes
//✅
router.get(
  '/cashcard/products',
  validateRequest({
    query: getCashCardProductsQuerySchema,
  }),
  externalController.getCashCardProducts.bind(externalController),
);
//✅
router.get(
  '/cashcard/cards/by-user',
  validateRequest({
    query: getCashCardsByUserQuerySchema,
  }),
  externalController.getCashCards.bind(externalController),
);
//✅
router.post(
  '/cashcard/verify-pin',
  validateRequest({
    body: verifyCashCardPinExternalBodySchema,
  }),
  externalController.verifyCashCardPin.bind(externalController),
);
//✅
router.post(
  '/cashcard/remove-gift-card',
  validateRequest({
    body: removeGiftCardBodySchema,
  }),
  externalController.removeGiftCard.bind(externalController),
);
//✅
router.post(
  '/cashcard/reserve',
  validateRequest({
    body: externalCashCardReserveBodySchema,
  }),
  externalController.createCashCardReservation.bind(externalController),
);
//✅
router.post(
  '/emaar-customer',
  validateRequest({
    body: externalEmaarCustomerBodySchema,
  }),
  externalController.upsertEmaarCustomer.bind(externalController),
);

//✅
router.get(
  '/cart-reservation',
  validateRequest({
    query: externalEmaarIdentityQuerySchema,
  }),
  externalController.getEmaarCartReservation.bind(externalController),
);
//✅
router.get(
  '/booked-items',
  validateRequest({
    query: externalEmaarIdentityQuerySchema,
  }),
  externalController.getEmaarBookedItems.bind(externalController),
);

export default router;
