# External distributor API — Event routes

Reference for frontend and integrators. All paths below are mounted under **`/external`** (see `src/routes/index.ts`). Example base: `https://<host>/external`.

## Authentication

Routes in this document sit **after** `verifyExternalAccessKey` in `external.route.ts`. Each request must include the distributor JWT:

| Method              | Name                  | Example                                   |
| ------------------- | --------------------- | ----------------------------------------- |
| Header              | `X-Access-Key-Secret` | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` |
| Query (alternative) | `access_key_secret`   | Same JWT as query string on GET requests  |

JWT payload must include `distributor_id` (positive number). Optional `api_key` may be present. Signing uses `EXTERNAL_JWT_SECRET` or `JWT_SECRET`.

## Content type

Use **`Content-Type: application/json`** for all `POST` bodies.

---

## GET `/external/events`

Paginated list of published **EVENT** products allowed for the authenticated distributor.

### Query parameters

All query params are **optional** unless noted. Validation uses Joi with `convert: true` (numbers may be sent as strings in the query string).

| Parameter      | Type    | Constraints                                      | Sample value                            |
| -------------- | ------- | ------------------------------------------------ | --------------------------------------- |
| `page`         | integer | ≥ 1                                              | `1`                                     |
| `limit`        | integer | 1–100                                            | `20`                                    |
| `category_ids` | string  | Comma-separated positive integers, no spaces     | `3,7,12`                                |
| `screen_id`    | integer | Positive                                         | `5`                                     |
| `season`       | string  | `YYYY-YY` or `YYYY-YYYY`                         | `2026-26` or `2026-2027`                |
| `date`         | string  | **`dd-mm-yyyy`** (day first)                     | `17-04-2026`                            |
| `tags`         | string  | Comma-separated; each token `upcoming` or `past` | `upcoming` or `past` or `upcoming,past` |
| `locale`       | string  | Max 32 chars; may be empty                       | `en` or `ar`                            |

### Example requests

```http
GET /external/events?page=1&limit=8
GET /external/events?page=2&limit=20&category_ids=2,5&screen_id=1&season=2026-2026
GET /external/events?date=17-04-2026&tags=upcoming&locale=en
```

---

## GET `/external/events/seasons`

Returns season metadata for the distributor’s allowed events. **No query parameters** are validated (empty object schema).

### Example

```http
GET /external/events/seasons
```

---

## GET `/external/events/categories`

Returns categories for the distributor’s catalogue. **No query parameters** are validated.

### Example

```http
GET /external/events/categories
```

---

## GET `/external/events/screens`

Returns screens (venues) for filtering events. **No query parameters** are validated.

### Example

```http
GET /external/events/screens
```

---

## POST `/external/events/seat-price`

Resolves a seat / price-card line price for a ticket class.

### JSON body

| Field             | Type    | Required | Sample |
| ----------------- | ------- | -------- | ------ |
| `price_card_id`   | integer | Yes      | `42`   |
| `ticket_class_id` | integer | Yes      | `2`    |

### Example body

```json
{
  "price_card_id": 42,
  "ticket_class_id": 2
}
```

---

## POST `/external/events/reservation`

Creates or updates an **event** cart reservation (distributor flow).

### JSON body (top level)

| Field            | Type           | Required | Notes / sample                                   |
| ---------------- | -------------- | -------- | ------------------------------------------------ |
| `reservation_id` | integer        | No       | Omit on first create; e.g. `1001` on update      |
| `customer_name`  | string         | Yes      | May be empty string `""` per schema              |
| `email`          | string (email) | Yes      | May be `""`                                      |
| `phone`          | string         | Yes      | May be `""`                                      |
| `items`          | array          | Yes      | Min length **1** (see row shape below)           |
| `selected_seats` | array          | No       | Seat map payloads (flexible keys, see validator) |

### `items[]` row

| Field                | Type            | Required | Sample                                      |
| -------------------- | --------------- | -------- | ------------------------------------------- |
| `product_id`         | integer         | Yes      | `2`                                         |
| `schedule_id`        | integer         | Yes      | `8841`                                      |
| `ticket_class_id`    | integer         | Yes      | `2`                                         |
| `ticket_type_id`     | integer         | Yes      | `4`                                         |
| `quantity`           | integer         | Yes      | ≥ 1 → `2`                                   |
| `base_price_card_id` | integer \| null | No       | `15` or `null`                              |
| `is_deleted`         | boolean         | No       | `false`                                     |
| `addons`             | array           | No       | `{ "id": 10, "quantity": 1, "price": 5.5 }` |
| `selected_addons`    | array           | No       | Same item shape as `addons`                 |

### Example body (minimal cart)

```json
{
  "customer_name": "Ada Lovelace",
  "email": "ada@example.com",
  "phone": "+971500000000",
  "items": [
    {
      "product_id": 2,
      "schedule_id": 8841,
      "ticket_class_id": 2,
      "ticket_type_id": 4,
      "quantity": 2,
      "base_price_card_id": 15
    }
  ]
}
```

`selected_seats` entries accept optional fields such as `seat_id`, `seatId`, `seat_row`, `seat_number`, `seat_chart_id`, `zone_name`, `ticket_class_id`, nested `ticket_class`, etc. (see `createEventReservationBodySchema` in `external.validator.ts`).

---

## POST `/external/events/reservation/transaction`

Completes checkout for an existing reservation (same idea as `POST /external/book` for payment payload).

### JSON body

| Field             | Type           | Required | Sample                   |
| ----------------- | -------------- | -------- | ------------------------ |
| `reservation_id`  | integer        | Yes      | `1001`                   |
| `customer_name`   | string         | Yes      | `"Ada Lovelace"` or `""` |
| `email`           | string (email) | Yes      | `"ada@example.com"`      |
| `phone`           | string         | Yes      | `"+971500000000"`        |
| `payment_mode_id` | integer        | Yes      | `3`                      |
| `payment_notes`   | string \| null | No       | `"Paid at counter"`      |

### Example body

```json
{
  "reservation_id": 1001,
  "customer_name": "Ada Lovelace",
  "email": "ada@example.com",
  "phone": "+971500000000",
  "payment_mode_id": 3,
  "payment_notes": null
}
```

Use **`GET /external/payment-modes`** to resolve valid `payment_mode_id` values for the distributor.

---

## GET `/external/events/reservation/:reservation_id/addons`

Add-ons applicable to lines in the given reservation.

### Path parameters

| Parameter        | Type             | Sample |
| ---------------- | ---------------- | ------ |
| `reservation_id` | positive integer | `1001` |

### Example

```http
GET /external/events/reservation/1001/addons
```

---

## GET `/external/events/booking/:transaction_id`

Booking / transaction summary for an event checkout.

### Path parameters

| Parameter        | Type             | Sample  |
| ---------------- | ---------------- | ------- |
| `transaction_id` | positive integer | `50042` |

### Example

```http
GET /external/events/booking/50042
```

---

## GET `/external/events/:slug`

Single event (product) by **slug** for the distributor.

### Path parameters

| Parameter | Type             | Sample              |
| --------- | ---------------- | ------------------- |
| `slug`    | non-empty string | `summer-jazz-night` |

### Query parameters

| Parameter | Type                                    | Sample |
| --------- | --------------------------------------- | ------ |
| `locale`  | string, max 32, optional / may be empty | `en`   |

### Example

```http
GET /external/events/summer-jazz-night?locale=en
```

---

## GET `/external/events/booking/:transaction_id/entity/:entity_type/:entity_id`

Entity-scoped booking details tied to a transaction.

### Path parameters

| Parameter        | Type             | Allowed values / sample                                    |
| ---------------- | ---------------- | ---------------------------------------------------------- |
| `transaction_id` | positive integer | `50042`                                                    |
| `entity_type`    | string           | **`business_unit`**, **`location`**, or **`sub_location`** |
| `entity_id`      | positive integer | `7`                                                        |

### Example

```http
GET /external/events/booking/50042/entity/business_unit/7
GET /external/events/booking/50042/entity/location/12
```

---

## POST `/external/events/booking/redeem`

Redeem bookings against a completed transaction context.

### JSON body

| Field              | Type                       | Required | Sample            |
| ------------------ | -------------------------- | -------- | ----------------- |
| `transaction_id`   | integer                    | Yes      | `50042`           |
| `business_unit_id` | integer                    | Yes      | `1`               |
| `product_id`       | integer                    | Yes      | `2`               |
| `booking_ids`      | array of positive integers | Yes      | `[101, 102, 103]` |

### Example body

```json
{
  "transaction_id": 50042,
  "business_unit_id": 1,
  "product_id": 2,
  "booking_ids": [101, 102]
}
```

---

## Route ordering note

`GET /external/events/reservation/...` and `GET /external/events/booking/...` are registered **before** `GET /external/events/:slug` so static path prefixes are not captured as slugs.

---

## Source of truth

Schemas live in **`backend/src/modules/external/external.validator.ts`**. Route wiring in **`backend/src/modules/external/external.route.ts`**. If validation rules change, update this document to match.
