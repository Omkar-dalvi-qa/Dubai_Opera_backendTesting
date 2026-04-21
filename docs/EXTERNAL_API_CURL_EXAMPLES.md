# External API - cURL Request Examples

This document provides cURL examples for all external distributor API endpoints.

## Base URL

```
http://localhost:3000/endpoint/v1/external
```

(Replace with your actual server URL)

**Note:** All routes are prefixed with `/endpoint/v1` as configured in the application.

## Authentication

All endpoints require authentication using **JWT**.

**Option 1: Header (Recommended)**

You can also send a **JWT** in `X-Access-Key-Secret` (recommended for expiry/rotation). The JWT must be signed with `EXTERNAL_JWT_SECRET` (or fallback `JWT_SECRET`) and include at least:

- `distributor_id` (number)
- `api_key` (string, optional but recommended)

Example token payload:

```json
{ "distributor_id": 12, "api_key": "your-access-key-id" }
```

**Non-expiry (current setup):** JWT expiry is not enforced right now. You can generate tokens without `expiresIn`.

**Header Example:**

```bash
-H "X-Access-Key-Secret: <your-jwt-token>"
```

**Option 2: Query Parameter**

```bash
?access_key_secret=<your-jwt-token>
```

---

## 1. Get All Business Units

Get all business units accessible to the distributor (filtered by distributor settings).

**Endpoint:** `GET /external/business-units`

**Query Parameters (Optional):**

- `search` - Search term for name, code, phone, email, or registration number
- `is_active` - Filter by active status: `true` or `false`

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/business-units?search=main&is_active=true" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

**Response:**

```json
{
  "success": true,
  "message": "Business units fetched successfully",
  "data": {
    "data": [
      {
        "id": "123e4567-e89b-12d3-a456-426614174000",
        "name": "Main Business Unit",
        "code": "MBU",
        "registration_number": "REG123",
        "phone_primary": "+1234567890",
        "email_primary": "contact@example.com",
        "is_franchise": false,
        "is_active": true,
        "timezone": "America/New_York",
        "created_at": "2025-01-01T00:00:00.000Z",
        "updated_at": "2025-01-01T00:00:00.000Z"
      }
    ],
    "total": 1
  }
}
```

---

## 2. Get All Products

Get all products accessible to the distributor.

**Endpoint:** `GET /external/products`

**Query Parameters (Optional):**

- `search` - Search term for name, SKU, or description
- `product_type` - Filter by product type: `SINGLE` or `BUNDLE`
- `status` - Filter by status: `DRAFT`, `PUBLISHED`, or `ARCHIVED`

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/products?search=adult&product_type=SINGLE&status=PUBLISHED" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

**Response:**

```json
{
  "success": true,
  "message": "Products fetched successfully",
  "data": {
    "data": [
      {
        "id": 1,
        "name": "Adult Ticket",
        "sku": "BU-001",
        "description": "Adult admission ticket",
        "short_description": "Adult",
        "product_type": "SINGLE",
        "status": "PUBLISHED",
        "business_unit_id": "uuid-here",
        "is_tax_inclusive": true,
        "created_at": "2025-01-01T00:00:00.000Z",
        "updated_at": "2025-01-01T00:00:00.000Z",
        "business_unit": {
          "id": "uuid-here",
          "name": "Business Unit Name"
        }
      }
    ],
    "total": 1
  }
}
```

---

## 3. Get Products by Business Unit

Get products for a specific business unit.

**Endpoint:** `GET /external/products/business-unit/:business_unit_id`

**Path Parameters:**

- `business_unit_id` (required) - UUID of the business unit

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/products/business-unit/123e4567-e89b-12d3-a456-426614174000" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

**Response:**

```json
{
  "success": true,
  "message": "Products fetched successfully",
  "data": {
    "data": [
      {
        "id": 1,
        "name": "Adult Ticket",
        "sku": "BU-001",
        "description": "Adult admission ticket",
        "product_type": "SINGLE",
        "status": "PUBLISHED",
        "business_unit_id": "123e4567-e89b-12d3-a456-426614174000",
        "business_unit": {
          "id": "123e4567-e89b-12d3-a456-426614174000",
          "name": "Business Unit Name"
        }
      }
    ],
    "total": 1
  }
}
```

---

## 4. Get All Schedules

Get all schedules accessible to the distributor.

**Endpoint:** `GET /external/schedules`

**Query Parameters (Optional):**

- `date_from` - Start date in YYYY-MM-DD format
- `date_to` - End date in YYYY-MM-DD format

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/schedules?date_from=2025-12-01&date_to=2025-12-31" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

**Response:**

```json
{
  "success": true,
  "message": "Schedules fetched successfully",
  "data": {
    "data": [
      {
        "id": "schedule-uuid",
        "business_unit_id": "bu-uuid",
        "sale_channel_id": "channel-uuid",
        "product_id": 1,
        "date": "2025-12-18T00:00:00.000Z",
        "days_of_week": "MON",
        "time_slots": "time-slot-uuid",
        "is_active": true,
        "product": {
          "id": 1,
          "name": "Adult Ticket"
        },
        "business_unit": {
          "id": "bu-uuid",
          "name": "Business Unit Name"
        },
        "sale_channel": {
          "id": "channel-uuid",
          "name": "Online"
        },
        "price_card": {
          "id": "card-uuid",
          "name": "Standard",
          "color": "#3b82f6"
        }
      }
    ],
    "total": 1
  }
}
```

---

## 5. Get Detailed Schedule by Date & Product

Get detailed schedule information for a specific date and product, including ticket types, classes, prices, and all time slots for that date.

**Endpoint:** `GET /external/schedules/date/:date/product/:product_id`

**Path Parameters:**

- `date` (required) - Date in `YYYY-MM-DD` format
- `product_id` (required) - Product ID (number)

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/schedules/date/2025-12-18/product/9" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

**Response:**

```json
{
  "success": true,
  "message": "Schedule fetched successfully",
  "data": {
    "business_unit_id": "3d610622-b8c5-47da-8e60-6390471dcb71",
    "sale_channel_id": "1d7570c8-fa53-43ec-8c08-7f2fbd2f2454,4f1a2b33-aaaa-bbbb-cccc-123456789000",
    "sales_channels": ["WEB", "POS"],
    "product_id": 9,
    "date": "2025-12-18T00:00:00.000Z",
    "days_of_week": "THU",
    "product_data": [
      {
        "price_card_id": "3c73f2a9-f989-4ef2-8643-27354066dd72",
        "ticket_class": "Gold",
        "ticket_class_id": "cc196e4b-3599-4559-b2b5-e508ca85a60a",
        "ticket_type": "Adult",
        "ticket_type_id": "d3d9cbab-0c1d-4bbe-ac93-ea9e2f267dfb",
        "ticketPrice": 10,
        "time_slot_range": [
          {
            "id": 1,
            "start_time": "2025-12-18T09:00:00.000Z",
            "end_time": "2025-12-18T12:00:00.000Z"
          },
          {
            "id": 2,
            "start_time": "2025-12-18T13:00:00.000Z",
            "end_time": "2025-12-18T16:00:00.000Z"
          }
        ]
      },
      {
        "price_card_id": "3c73f2a9-f989-4ef2-8643-27354066dd72",
        "ticket_class": "Gold",
        "ticket_class_id": "cc196e4b-3599-4559-b2b5-e508ca85a60a",
        "ticket_type": "Child",
        "ticket_type_id": "e9a7c2de-aaaa-bbbb-cccc-111122223333",
        "ticketPrice": 5,
        "time_slot_range": [
          {
            "id": 1,
            "start_time": "2025-12-18T09:00:00.000Z",
            "end_time": "2025-12-18T12:00:00.000Z"
          },
          {
            "id": 2,
            "start_time": "2025-12-18T13:00:00.000Z",
            "end_time": "2025-12-18T16:00:00.000Z"
          }
        ]
      }
    ]
  }
}
```

---

## 6. Create / Update Reservation

Create or update a reservation using the external API. This wraps the internal POS `upsertReservation` logic and will calculate prices and taxes based on your configuration.

**Endpoint:** `POST /external/reserve`

**Request Body:**

- `reservation_items` (required) - Array of items to reserve:
  - `date` - Visit date in `YYYY-MM-DD` format
  - `category_id` - Optional category or package identifier
  - `product_id` - Product ID (number)
  - `ticket_class` - Object with `id` (number) and `name`
  - `ticket_type` - Object with `id` (number) and `name`
  - `price` - Unit price from your side (system will validate/override with its own pricing)
  - `selcted_addons` - Array of selected addons: `{ id, quantity, price }`
  - `quantity` - Number of tickets
  - `schedule_id` - Schedule ID (number) returned from the schedules APIs

**cURL Request:**

```bash
curl -X POST "http://localhost:3000/endpoint/v1/external/reserve" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "reservation_items": [
      {
        "date": "2025-12-23",
        "category_id": "",
        "product_id": 9,
        "ticket_class": {
          "id": 1,
          "name": "Gold"
        },
        "ticket_type": {
          "id": 1,
          "name": "Adult"
        },
        "price": 100,
        "selcted_addons": [
          {
            "id": 1,
            "quantity": 2,
            "price": 10
          }
        ],
        "quantity": 1,
        "schedule_id": 123
      }
    ]
  }'
```

**Response (example):**

```json
{
  "success": true,
  "message": "Reservation created successfully",
  "data": {
    "id": 123,
    "customer_name": null,
    "email": null,
    "phone": null,
    "status": "ACTIVE",
    "expires_at": "2025-12-22T11:12:35.450Z",
    "sub_total": 120,
    "tax_amount": 6,
    "discount_amount": 0,
    "grand_total": 126,
    "reservation_items": [
      {
        "id": "reservation-item-uuid",
        "schedule_id": "128e0e82-ca52-4501-9130-824ed5a5d8cf",
        "product_id": 9,
        "ticket_class_id": "cc196e4b-3599-4559-b2b5-e508ca85a60a",
        "ticket_type_id": "d3d9cbab-0c1d-4bbe-ac93-ea9e2f267dfb",
        "quantity": 1,
        "unit_price": 100,
        "addon_amount": 20,
        "tax_amount": 6,
        "total_price": 126
      }
    ]
  }
}
```

---

## 7. Create Booking (Convert Reservation to Transaction)

Create a booking/transaction for an existing reservation using the external API. This wraps the internal POS `createTransaction` logic.

**Endpoint:** `POST /external/book`

**Request Body:**

- `reservation_id` (required) - Reservation ID (number)
- `pos_user_id` (optional) - POS user ID to attribute the booking (number). If omitted, server picks a default POS user for the distributor’s organization.
- `customer_name` (required) - Customer name (string)
- `email` (required) - Customer email (string)
- `phone` (required) - Customer phone (string)
- `payment_mode_id` (required) - Payment mode ID (number)
- `terminal_id` (optional) - Terminal ID (number)
- `payment_notes` (optional) - Notes (string)

**cURL Request:**

```bash
curl -X POST "http://localhost:3000/endpoint/v1/external/book" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "reservation_id": 123,
    "customer_name": "John Doe",
    "email": "john@example.com",
    "phone": "+971500000000",
    "payment_mode_id": 1,
    "payment_notes": "External booking"
  }'
```

---

## 8. Get Booking Details

Fetch booking (transaction) details for a previously created booking. This wraps the internal POS `getBookingDetails` logic.

**Endpoint:** `GET /external/book/:transaction_id`

**Path Parameters:**

- `transaction_id` (required) - Transaction ID (number)

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/book/456" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

---

## 9. Get Addons for Reservation

Fetch available addons for items in a reservation. This wraps the internal POS `getAddons` logic.

**Endpoint:** `GET /external/addons/:reservation_id`

**Path Parameters:**

- `reservation_id` (required) - Reservation ID (number)

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/addons/123" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

---

## 10. Get Addons for Product

Fetch available addons for a specific product. Returns addons grouped by schedules (if schedules exist) or all addons for the product.

**Endpoint:** `GET /external/addons/product/:product_id`

**Path Parameters:**

- `product_id` (required) - Product ID (number)

**cURL Request:**

```bash
curl -X GET "http://localhost:3000/endpoint/v1/external/addons/product/9" \
  -H "X-Access-Key-Secret: <your-jwt-token>" \
  -H "Content-Type: application/json"
```

**Response:**

```json
{
  "success": true,
  "message": "Addons fetched successfully",
  "data": [
    {
      "schedule_id": 123,
      "time_slot_label": "09:00 - 17:00",
      "product_id": 9,
      "ticket_class_id": null,
      "ticket_type_id": null,
      "addons": [
        {
          "id": 1,
          "name": "Photo Package",
          "image_url": "https://example.com/images/photo-package.jpg",
          "price": 25.00
        },
        {
          "id": 2,
          "name": "Audio Guide",
          "image_url": "https://example.com/images/audio-guide.jpg",
          "price": 10.00
        }
      ]
    },
    {
      "schedule_id": 124,
      "time_slot_label": "18:00 - 21:00",
      "product_id": 9,
      "ticket_class_id": null,
      "ticket_type_id": null,
      "addons": [
        {
          "id": 1,
          "name": "Photo Package",
          "image_url": "https://example.com/images/photo-package.jpg",
          "price": 25.00
        },
        {
          "id": 2,
          "name": "Audio Guide",
          "image_url": "https://example.com/images/audio-guide.jpg",
          "price": 10.00
        }
      ]
    }
  ]
}
```

**Note:** If the product has no schedules, the response will contain a single object with `schedule_id` and `time_slot_label` set to `null`, but still include all addons for the product.

---

## Error Responses

### Authentication Error (401)

```json
{
  "success": false,
  "message": "Access key ID and secret are required",
  "statusCode": 401
}
```

### Invalid Credentials (401)

```json
{
  "success": false,
  "message": "Invalid access key credentials",
  "statusCode": 401
}
```

### Access Denied (401)

```json
{
  "success": false,
  "message": "Access denied to this business unit",
  "statusCode": 401
}
```

### Validation Error (400)

```json
{
  "success": false,
  "message": "Validation error",
  "errors": [
    {
      "field": "date",
      "message": "date must be in YYYY-MM-DD format"
    }
  ],
  "statusCode": 400
}
```

### No Data Available (200)

```json
{
  "success": true,
  "message": "No products available for this distributor",
  "data": {
    "data": [],
    "total": 0
  }
}
```

---

## Notes

1. **Authentication**: Always include access keys via headers (recommended) or query parameters
2. **Date Format**: All dates must be in `YYYY-MM-DD` format (e.g., `2025-12-18`)
3. **Business Unit ID**: Must be a valid UUID
4. **Filtering**: Products are automatically filtered based on distributor settings (business_unit_id, product_id, sale_channel_id)
5. **Status**: Only `PUBLISHED` products are returned for external API
6. **Rate Limiting**: Consider implementing rate limiting for production use
7. **Query Parameters**: All query parameters are optional. Omit any parameters you don't need to filter by.

---

## Quick Reference

| Endpoint                           | Method | Auth     | Path Params      | Query Params                 |
| ---------------------------------- | ------ | -------- | ---------------- | ---------------------------- |
| Get All Business Units             | GET    | Required | -                | search, is_active            |
| Get All Products                   | GET    | Required | -                | search, product_type, status |
| Get Products by BU                 | GET    | Required | business_unit_id | -                            |
| Get All Schedules                  | GET    | Required | -                | date_from, date_to           |
| Get Detailed Schedule by Date/Prod | GET    | Required | date, product_id | -                            |
| Create / Update Reservation        | POST   | Required | -                | -                            |
| Create Booking (Transaction)       | POST   | Required | -                | -                            |
| Get Booking Details                | GET    | Required | transaction_id   | -                            |
| Get Addons for Reservation         | GET    | Required | reservation_id   | -                            |
| Get Addons for Product             | GET    | Required | product_id       | -                            |

---

## Testing with Environment Variables

You can set environment variables for easier testing:

```bash
export API_BASE_URL="http://localhost:3000"
export ACCESS_KEY_SECRET="<your-jwt-token>"

# Then use in curl:
curl -X GET "${API_BASE_URL}/endpoint/v1/external/products?search=adult&product_type=SINGLE&status=PUBLISHED" \
  -H "X-Access-Key-Secret: ${ACCESS_KEY_SECRET}"
```
