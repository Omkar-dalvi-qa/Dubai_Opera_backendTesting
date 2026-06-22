# PostHog Logging Plan — nuvio-backend

Systematic file-by-file plan. Work top to bottom. Check off each file when done.

---

## Quick start (4 rules)

| #   | Rule                                                                                           |
| --- | ---------------------------------------------------------------------------------------------- |
| 1   | Use `logger` or `secureLogger` from `@/config/logger` — **never** `console.log`                |
| 2   | Every log needs: `type`, `module`, `operation` + business ids (`orderId`, `orderNumber`, etc.) |
| 3   | PostHog is **opt-in**: add `posthog: true` (or spread `POSTHOG_SEND`) only in allowed flows    |
| 4   | On errors in allowed flows: `logger.error({ posthog: true, err, ...metadata }, 'message')`     |

PostHog runs in **production only**. By default, logs stay local — nothing is sent unless `posthog: true`.

### Allowed PostHog flows

| Flow | Files |
|------|-------|
| Booking | `external-new/booking/booking.logging.ts`, `pos/booking/booking.service.ts` |
| Email | `email.service.ts`, `bookingConfirmedEmail.ts` |
| DET sync | `detSyncBooking.ts`, `det.service.ts` |
| Error middleware | `errorHandler.ts`, `prismaErrorHandler.ts` |
| Payment gateway | `payment.logging.ts`, `payment.service.ts` |

**Local-only (no PostHog):** server startup, HTTP access logs (`accessLogger`), addons, PDF utils, cron lifecycle noise.

**PostHog opt-in flows:** booking, email, DET sync, error middleware, **payment gateway** (`payment.logging.ts`).

```ts
import { logger, POSTHOG_SEND } from '@/config/logger';

logger.info(
  {
    ...POSTHOG_SEND,
    type: 'booking_created',
    module: 'pos',
    operation: 'createTransaction',
    imp_log_key: 'pos.booking.createTransaction',
    orderNumber,
  },
  'Booking created',
);

logger.error(
  {
    ...POSTHOG_SEND,
    type: 'booking_failed',
    module: 'pos',
    operation: 'createTransaction',
    imp_log_key: 'pos.booking.createTransaction',
    orderNumber,
    err: error,
  },
  'Booking failed',
);
// Exceptions are auto-captured when posthog: true and err is present
```

| Use                       | When                                             |
| ------------------------- | ------------------------------------------------ |
| `logger`                  | Normal logs                                      |
| `secureLogger`            | Payment, auth (masks token/password/secret)      |
| `POSTHOG_SEND`            | Spread into payloads in allowed flows only       |
| `capturePosthogException` | Error middleware only (logger uses `error` shape, not `err`) |

---

## `logger` vs `secureLogger`

Both are defined in `src/config/logger.ts`. Same API — difference is **when sensitive fields get masked**.

### `logger`

Main app logger (pino). Use for normal business logs.

```ts
import { logger } from '@/config/logger';

logger.info({ type: 'booking_created', module: 'pos', orderNumber }, 'Booking created');
logger.error({ type: 'booking_failed', err: error }, 'Booking failed');
```

| | |
|---|---|
| Local log files | Writes data as-is |
| PostHog (production) | Only when `posthog: true`; masks sensitive keys before send |
| Use for | Booking, cron, DET, email, external API |

---

### `secureLogger`

Wrapper around `logger` that masks sensitive fields **before** writing anywhere.

```ts
import { secureLogger } from '@/config/logger';

secureLogger.info(
  { type: 'payment_initiated', module: 'payment', orderId, apiKey: '...' },
  'Payment initiated',
);
// apiKey → '[MASKED]' in local files AND PostHog
```

**Masked keys** (any key name containing): `password`, `token`, `secret`, `key`, `authorization`, `cookie`, `session`

| | |
|---|---|
| Local log files | Masks sensitive keys first |
| PostHog (production) | Only when `posthog: true`; masks sensitive keys first |
| Use for | Payment, auth, anything with credentials |

---

### Comparison

| | `logger` | `secureLogger` |
|---|----------|----------------|
| Local log files | Data as-is | Sensitive keys → `[MASKED]` |
| PostHog | Only when `posthog: true` | Only when `posthog: true` |
| Import | `@/config/logger` | `@/config/logger` |
| Syntax | `.info(obj, msg)` | `.info(obj, msg)` |

### Which to use

| File / module | Use |
|---------------|-----|
| `payment.service.ts` | `secureLogger` |
| `payment.controller.ts` | `secureLogger` |
| `auth.service.ts` | `secureLogger` |
| `booking.service.ts` | `logger` |
| `external-new/booking/*.ts` | `logger` |
| `bookingConfirmedEmail.ts` | `logger` |
| `det.service.ts` | `logger` |
| `email.service.ts` | `logger` |

### Wrong vs right (payment)

```ts
// ❌ token may appear in local log file
logger.info({ token: 'abc123', orderId }, 'Payment initiated');

// ✅ token masked everywhere
secureLogger.info({ token: 'abc123', orderId }, 'Payment initiated');
// → { token: '[MASKED]', orderId: '...' }
```

On errors, use the same one you use for info — with `err: error` in the object:

```ts
secureLogger.error(
  { type: 'payment_callback_failed', module: 'payment', operation: 'handleUpgCallback', orderId, err: error },
  'Payment callback failed',
);
void capturePosthogException(error, { module: 'payment', source: 'payment.service', operation: 'handleUpgCallback', orderId });
```

---

## How to write logger messages

### Syntax (always this order)

```ts
logger.info(  { ...structured fields },  'Short human message' );
logger.warn(  { ...structured fields },  'Short human message' );
logger.error( { ...structured fields },  'Short human message' );
```

- **Arg 1 (object)** → PostHog filters, dashboards, alerts (`type`, `module`, `operation`, ids)
- **Arg 2 (string)** → readable sentence in logs / PostHog log body

### Message rules

| Rule        | Do                                                      | Don't                                          |
| ----------- | ------------------------------------------------------- | ---------------------------------------------- |
| Length      | 3–8 words                                               | Long sentences or full error stacks in message |
| Tense       | Past tense for done actions: `Booking created`          | `Creating booking...`                          |
| IDs         | Put `orderNumber`, `orderId` in **object**, not message | `Booking created for order ABC123`             |
| Errors      | Put error in object as `err: error`                     | Put stack trace in message string              |
| Duplication | Message = plain English of `type`                       | Different meaning in message vs `type`         |

### Object fields (always include)

```ts
{
  type: 'booking_created',     // from event catalog — for PostHog filter
  module: 'pos',              // pos | payment | external | cron | auth | integration
  operation: 'createTransaction',  // function name
  orderNumber: '...',         // business ids (add what you have)
  organizationId: 1,
  err: error,                  // errors only — pino serializes stack
}
```

### Message examples by event

Copy these pairs exactly — change only the ids in the object.

#### Payment

```ts
secureLogger.info(
  {
    type: 'payment_initiated',
    module: 'payment',
    operation: 'initiateRedirectPayment',
    orderId,
    amount,
    gateway: 'UPG',
  },
  'Payment initiated',
);

secureLogger.info(
  { type: 'payment_callback_received', module: 'payment', operation: 'handleUpgCallback', orderId },
  'Payment callback received',
);

secureLogger.info(
  {
    type: 'payment_confirmed',
    module: 'payment',
    operation: 'handleUpgCallback',
    orderId,
    gatewayStatus: 'SUCCESS',
  },
  'Payment confirmed',
);

secureLogger.error(
  {
    type: 'payment_callback_failed',
    module: 'payment',
    operation: 'handleUpgCallback',
    orderId,
    gatewayStatus,
    err: error,
  },
  'Payment callback failed',
);
void capturePosthogException(error, {
  module: 'payment',
  source: 'payment.service',
  operation: 'handleUpgCallback',
  orderId,
});

secureLogger.info(
  { type: 'payment_refund', module: 'payment', operation: 'refundBooking', orderId, refundAmount },
  'Payment refund started',
);

secureLogger.error(
  {
    type: 'payment_refund_failed',
    module: 'payment',
    operation: 'refundBooking',
    orderId,
    err: error,
  },
  'Payment refund failed',
);
void capturePosthogException(error, {
  module: 'payment',
  source: 'payment.service',
  operation: 'refundBooking',
  orderId,
});
```

#### POS booking

```ts
logger.info(
  {
    type: 'booking_started',
    module: 'pos',
    operation: 'upsertReservation',
    orderNumber,
    terminalId,
  },
  'Booking started',
);

logger.info(
  {
    type: 'booking_created',
    module: 'pos',
    operation: 'createTransaction',
    orderNumber,
    totalAmount,
  },
  'Booking created',
);

logger.info(
  {
    type: 'booking_voided',
    module: 'pos',
    operation: 'voidTransaction',
    orderNumber,
    transactionId,
  },
  'Booking voided',
);

logger.warn(
  {
    type: 'capacity_constraint',
    module: 'pos',
    operation: 'createTransaction',
    scheduleId,
    requestedQty,
  },
  'Capacity constraint hit',
);

logger.error(
  {
    type: 'booking_failed',
    module: 'pos',
    operation: 'createTransaction',
    orderNumber,
    err: error,
  },
  'Booking failed',
);
void capturePosthogException(error, {
  module: 'pos',
  source: 'booking.service',
  operation: 'createTransaction',
  orderNumber,
});
```

#### External booking

```ts
logger.info(
  {
    type: 'external_booking_started',
    module: 'external',
    operation: 'reserveNew',
    partnerId,
    reservationId,
  },
  'External booking started',
);

logger.info(
  {
    type: 'external_booking_created',
    module: 'external',
    operation: 'checkout',
    partnerId,
    orderNumber,
  },
  'External booking created',
);

logger.warn(
  {
    type: 'external_booking_validation_failed',
    module: 'external',
    operation: 'checkout',
    partnerId,
    field: 'schedule_id',
  },
  'External booking validation failed',
);

logger.error(
  {
    type: 'external_booking_failed',
    module: 'external',
    operation: 'checkout',
    partnerId,
    orderNumber,
    err: error,
  },
  'External booking failed',
);
void capturePosthogException(error, {
  module: 'external',
  source: 'booking.service',
  operation: 'checkout',
  partnerId,
});
```

#### Email cron

```ts
logger.info(
  {
    type: 'pdf_generated',
    module: 'cron',
    operation: 'retryPendingBookingConfirmationEmails',
    orderNumber,
  },
  'PDF generated',
);

logger.error(
  {
    type: 'pdf_generation_failed',
    module: 'cron',
    operation: 'retryPendingBookingConfirmationEmails',
    orderNumber,
    err: error,
  },
  'PDF generation failed',
);

logger.info(
  {
    type: 'email_sent',
    module: 'cron',
    operation: 'retryPendingBookingConfirmationEmails',
    orderNumber,
    template: 'confirm',
  },
  'Email sent',
);

logger.error(
  {
    type: 'email_failed',
    module: 'cron',
    operation: 'retryPendingBookingConfirmationEmails',
    orderNumber,
    err: error,
  },
  'Email failed',
);
void capturePosthogException(error, {
  module: 'cron',
  source: 'bookingConfirmedEmail',
  operation: 'sendEmail',
  orderNumber,
});

logger.error(
  {
    type: 'email_cron_batch_failed',
    module: 'cron',
    operation: 'retryPendingBookingConfirmationEmails',
    err: error,
  },
  'Email cron batch failed',
);
```

#### DET / integrations

```ts
logger.info(
  { type: 'det_sync_started', module: 'cron', operation: 'syncDetPerformance', recordCount },
  'DET sync started for performace code',
);

logger.info(
  {
    type: 'det_sync_completed',
    module: 'cron',
    operation: 'syncDetPerformance',
    performanceCode,
    recordCount,
  },
  'DET sync completed for performace code',
);

logger.error(
  {
    type: 'det_api_error',
    module: 'integration',
    operation: 'request',
    organizationId,
    statusCode,
    err: error,
  },
  'DET API error ',
);
void capturePosthogException(error, {
  module: 'integration',
  source: 'det.service',
  operation: 'request',
  organizationId,
});
```

#### Auth

```ts
secureLogger.info(
  { type: 'auth_login_success', module: 'auth', operation: 'login', userId, role },
  'Login successful',
);

secureLogger.warn(
  { type: 'auth_login_failed', module: 'auth', operation: 'login', identifier: email },
  'Login failed',
);

secureLogger.warn(
  {
    type: 'auth_token_invalid',
    module: 'auth',
    operation: 'verifyToken',
    reason: 'expired',
    path: req.path,
  },
  'Auth token invalid',
);
```

### Quick reference: `type` → message

| `type`                      | Message string              |
| --------------------------- | --------------------------- |
| `payment_initiated`         | `Payment initiated`         |
| `payment_confirmed`         | `Payment confirmed`         |
| `payment_callback_received` | `Payment callback received` |
| `payment_callback_failed`   | `Payment callback failed`   |
| `payment_refund`            | `Payment refund started`    |
| `payment_refund_failed`     | `Payment refund failed`     |
| `booking_started`           | `Booking started`           |
| `booking_created`           | `Booking created`           |
| `booking_voided`            | `Booking voided`            |
| `booking_failed`            | `Booking failed`            |
| `external_booking_created`  | `External booking created`  |
| `external_booking_failed`   | `External booking failed`   |
| `email_sent`                | `Email sent`                |
| `email_failed`              | `Email failed`              |
| `pdf_generated`             | `PDF generated`             |
| `pdf_generation_failed`     | `PDF generation failed`     |
| `det_sync_started`          | `DET sync started`          |
| `det_sync_completed`        | `DET sync completed`        |
| `det_sync_failed`           | `DET sync failed`           |
| `auth_login_success`        | `Login successful`          |
| `auth_login_failed`         | `Login failed`              |

### Wrong vs right

```ts
// ❌ Wrong — no structure, no PostHog filter
console.log('payment done', orderId);
logger.info(`Payment done for ${orderId}`);

// ❌ Wrong — ids in message, no type
logger.info({ orderId }, `Payment initiated for order ${orderId}`);

// ❌ Wrong — stack in message
logger.error({ orderId }, error.stack);

// ✅ Right
secureLogger.info(
  {
    type: 'payment_initiated',
    module: 'payment',
    operation: 'initiateRedirectPayment',
    orderId,
    amount,
  },
  'Payment initiated',
);

// ✅ Right — error
secureLogger.error(
  {
    type: 'payment_callback_failed',
    module: 'payment',
    operation: 'handleUpgCallback',
    orderId,
    err: error,
  },
  'Payment callback failed',
);
```

---

## Event catalog (copy `type` from here)

| `type`                               | `module`    | Level | Meaning                            |
| ------------------------------------ | ----------- | ----- | ---------------------------------- |
| `payment_initiated`                  | payment     | info  | Gateway session / redirect started |
| `payment_confirmed`                  | payment     | info  | Callback success, reservation paid |
| `payment_callback_received`          | payment     | info  | Webhook hit                        |
| `payment_callback_failed`            | payment     | error | Callback or status check failed    |
| `payment_refund`                     | payment     | info  | Refund started                     |
| `payment_refund_failed`              | payment     | error | Refund failed                      |
| `pay_later_initiated`                | payment     | info  | Pay-later link created             |
| `booking_started`                    | pos         | info  | Reservation created                |
| `booking_created`                    | pos         | info  | Transaction / checkout committed   |
| `booking_confirmed`                  | pos         | info  | Booking confirmed                  |
| `booking_voided`                     | pos         | info  | Transaction voided                 |
| `booking_cancelled`                  | pos         | info  | Reservation cancelled              |
| `booking_failed`                     | pos         | error | Checkout / upsert rollback         |
| `booking_void_failed`                | pos         | error | Void failed                        |
| `capacity_constraint`                | pos         | warn  | Not enough seats                   |
| `seat_lock_failed`                   | pos         | warn  | Seat lock timeout                  |
| `seats_booked`                       | pos         | info  | Seats marked booked                |
| `seats_released`                     | pos         | info  | Seats released                     |
| `external_booking_started`           | external    | info  | Partner reserve                    |
| `external_booking_created`           | external    | info  | Partner checkout done              |
| `external_booking_failed`            | external    | error | Partner checkout failed            |
| `external_booking_validation_failed` | external    | warn  | Bad partner payload                |
| `email_sent`                         | cron        | info  | Confirmation / void email sent     |
| `email_failed`                       | cron        | error | Email send failed                  |
| `pdf_generated`                      | cron        | info  | Ticket/receipt PDF ready           |
| `pdf_generation_failed`              | cron        | error | PDF failed                         |
| `email_cron_batch_failed`            | cron        | error | Whole email cron batch failed      |
| `det_sync_started`                   | cron        | info  | DET sync batch start               |
| `det_sync_completed`                 | cron        | info  | DET performance synced             |
| `det_sync_failed`                    | cron        | error | DET sync failed                    |
| `det_api_error`                      | integration | error | DET HTTP error                     |
| `auth_login_success`                 | auth        | info  | Login OK                           |
| `auth_login_failed`                  | auth        | warn  | Login failed                       |
| `auth_token_invalid`                 | auth        | warn  | JWT rejected                       |

---

## Folder map

```
src/
├── config/logger.ts                         ✅ Done — opt-in via posthog: true
├── services/posthog-logs.service.ts         ✅ Done
├── server.ts                                ✅ Done
├── middleware/accessLog.ts                  ✅ Done
├── middleware/errorHandler.ts               ✅ Done
├── middleware/prismaErrorHandler.ts         ✅ Done
│
├── modules/v1/payment/
│   ├── payment.service.ts                   ⬜
│   └── payment.controller.ts                ⬜
│
├── modules/v1/pos/booking/
│   ├── booking.service.ts                   ⬜
│   └── booking.controller.ts                ⬜
│
├── modules/v1/external-new/booking/
│   ├── booking.service.ts                   ⬜
│   └── booking.controller.ts                ⬜
│
├── cron/bookingConfirmedEmail.ts            ⬜
│
├── cron/detSyncBooking.ts                   ⬜
├── cron/detCancelBooking.ts                 ⬜
├── utils/det.service.ts                     ⬜
├── utils/email.service.ts                   ⬜
├── utils/generateTicketPdf.ts               ⬜
├── utils/generateReceiptPdf.ts              ⬜
├── modules/v1/internalData/internal-data.service.ts  ⬜
│
├── modules/v1/auth/auth.service.ts          ⬜
├── middleware/authmiddleware.ts             ⬜
├── middleware/externalAuth.ts               ⬜
├── middleware/requireActivePosSession.ts    ⬜
└── modules/v1/dashboard/products/products.service.ts ⬜
```

Change `⬜` → `✅` in this doc as you complete each file.

---

## Files to instrument

### Payment

| File | Events to add | Cleanup |
| ---- | ------------- | ------- |
| `payment.service.ts` | `payment_initiated`, `pay_later_initiated`, `payment_callback_received`, `payment_confirmed`, `payment_callback_failed` + exception | Remove `console.log` / `console.warn` |
| `payment.controller.ts` | `payment_callback_received`, `payment_initiated`, `payment_callback_failed` + exception in catch | — |

### POS booking

| File | Events to add | Cleanup |
| ---- | ------------- | ------- |
| `booking.service.ts` | `booking_started`, `booking_created`, `booking_voided`, `booking_cancelled`, `seats_booked`, `seats_released`, `booking_failed`, `capacity_constraint`, `seat_lock_failed` + exception | Remove all `console.log` / `console.error` |
| `booking.controller.ts` | `booking_started`, `booking_voided`, `booking_failed` + exception in catch | — |

### External booking

| File | Events to add | Cleanup |
| ---- | ------------- | ------- |
| `external-new/booking/booking.service.ts` | `external_booking_started`, `external_booking_created`, `external_booking_failed`, `payment_refund`, `payment_refund_failed`, `external_booking_validation_failed` + exception | — |
| `external-new/booking/booking.controller.ts` | `external_booking_started`, `payment_refund`, `external_booking_failed` + exception in catch | — |

### Email cron

| File | Events to add | Cleanup |
| ---- | ------------- | ------- |
| `cron/bookingConfirmedEmail.ts` | `pdf_generated`, `pdf_generation_failed`, `email_sent`, `email_failed`, `email_cron_batch_failed` + exception | Uncomment per-order catch block, add `type` field |

### Integrations

| File | Events to add | Cleanup |
| ---- | ------------- | ------- |
| `cron/detSyncBooking.ts` | `det_sync_started`, `det_sync_completed`, `det_sync_failed` | Replace `console.log` |
| `cron/detCancelBooking.ts` | `payment_refund`, `det_sync_failed` | Replace `console.log` |
| `utils/det.service.ts` | `det_api_error` + exception on all HTTP failures | Extend existing pattern |
| `utils/email.service.ts` | `email_sent`, `email_failed` + exception | Replace `console.log` |
| `utils/generateTicketPdf.ts` | `pdf_generated`, `pdf_generation_failed` | — |
| `utils/generateReceiptPdf.ts` | `pdf_generated`, `pdf_generation_failed` | — |
| `internal-data.service.ts` | `internal_data_sync`, `internal_data_sync_failed` + exception | — |

### Auth & dashboard

| File | Events to add | Cleanup |
| ---- | ------------- | ------- |
| `auth/auth.service.ts` | `auth_login_success`, `auth_login_failed` (use `secureLogger`) | — |
| `middleware/authmiddleware.ts` | `auth_token_invalid` | — |
| `middleware/externalAuth.ts` | `external_auth_failed` | — |
| `middleware/requireActivePosSession.ts` | `pos_session_expired` | — |
| `dashboard/products/products.service.ts` | `product_published`, `product_sync_failed` | Replace `console.log` |
| `dashboard/scheduler/scheduler.service.ts` | `schedule_updated`, `schedule_capacity_changed` | — |

### Checklist

- [ ] `payment.service.ts`
- [ ] `payment.controller.ts`
- [ ] `pos/booking/booking.service.ts`
- [ ] `pos/booking/booking.controller.ts`
- [ ] `external-new/booking/booking.service.ts`
- [ ] `external-new/booking/booking.controller.ts`
- [ ] `cron/bookingConfirmedEmail.ts`
- [ ] `cron/detSyncBooking.ts`
- [ ] `cron/detCancelBooking.ts`
- [ ] `utils/det.service.ts`
- [ ] `utils/email.service.ts`
- [ ] `utils/generateTicketPdf.ts`
- [ ] `utils/generateReceiptPdf.ts`
- [ ] `internal-data.service.ts`
- [ ] `auth/auth.service.ts`
- [ ] `middleware/authmiddleware.ts`
- [ ] `middleware/externalAuth.ts`
- [ ] `middleware/requireActivePosSession.ts`
- [ ] `dashboard/products/products.service.ts`
- [ ] `dashboard/scheduler/scheduler.service.ts`

---

## Per-file workflow (repeat for every file)

```
1. Open file
2. Add imports: logger / secureLogger / POSTHOG_SEND (allowed flows only)
3. Find success path  → logger.info({ ...POSTHOG_SEND, type, module, operation, imp_log_key, ...ids })
4. Find catch block   → logger.error({ ...POSTHOG_SEND, type, module, operation, err, ...ids })
5. Remove console.log / console.error
6. Mark file ✅ in folder map above
```

---

## Do not log

- Passwords, tokens, API keys, card data
- Full gateway response bodies
- Every HTTP request (already in `accessLog.ts`)

---

## Validation & QA

- [ ] Unit test `maskSensitiveData` — sensitive keys never leak
- [ ] Test each instrumented path: success, fail, pending
- [ ] Confirm app works when PostHog is down (non-blocking)
- [ ] Daily check: `booking_created` ≈ DB reservations, `email_sent` ≈ emails sent

---

## First dashboards

1. **Booking funnel** — `booking_started` → `payment_initiated` → `payment_confirmed` → `booking_created`
2. **Payment reliability** — by gateway, status code, org
3. **Cron health** — success/fail, duration, rows processed
4. **Refund trends** — count + amount over time
5. **Email ops** — `email_sent` vs `email_failed` / `pdf_generation_failed`

---

## Ownership

| Role    | Responsibility                                               |
| ------- | ------------------------------------------------------------ |
| Backend | Add logs, payload safety, remove `console.log`               |
| Product | Define funnel KPIs, accept dashboards                        |
| Ops     | Set alert thresholds on `$exception`, payment/email failures |

---

## Next step

**Start here:** `src/modules/v1/payment/payment.service.ts`

Follow the per-file workflow. Work through the checklist above.
