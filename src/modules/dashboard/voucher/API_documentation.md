# Voucher API Documentation

## Overview
This module manages Vouchers, including creation, updating, retrieval, deletion, and bulk operations. It also supports voucher validation and redemption processes.

## Base URL
Relative to the module mount point (e.g., `/api/v1/dashboard/vouchers` or as configured in the main application router).

## Authentication
All endpoints require a valid user token (`verifyUserToken` middleware).

## Enums & Constants

### VoucherType
- `FIXED_AMOUNT`
- `PERCENTAGE`
- `COMPLEMENTARY`
- `PROMOTIONAL`
- `CORPORATE`
- `BXGY`
- `SPONSORED`
- `GIFT_CARD`
- `DISCOUNT`

### VoucherStatus
- `DRAFT` (Default)
- `ACTIVE`
- `INACTIVE`
- `SUSPENDED`
- `EXPIRED`
- `REDEEMED`

### ValueType
- `FIXED_AMOUNT`
- `PERCENTAGE`
- `BXGY`
- `COMPLEMENTARY`

## Endpoints

### 1. Get All Vouchers
**GET** `/`

Fetch a paginated list of vouchers with filtering and sorting options.

**Query Parameters:**
- `page` (number, default: 1): Page number.
- `limit` (number, default: 10): Items per page.
- `search` (string): Search by name, code, or description.
- `is_all` (boolean, default: false): If true, returns all records without pagination.
- `sort` (string, default: 'created_at:desc'): Sort field and order (e.g., `name:asc`).
- `is_limited` (boolean): If true, returns a limited set of fields (id, name, code).

**Response:**
```json
{
  "status": "success",
  "data": {
    "vouchers": {
      "data": [ ... ],
      "pageHeader": { ... },
      "tableHeader": [ ... ]
    },
    "total": 100
  },
  "message": "Vouchers fetched successfully"
}
```

### 2. Get Voucher by ID
**GET** `/:id`

Fetch detailed information for a specific voucher.

**Parameters:**
- `id` (number): Voucher ID.

**Response:**
```json
{
  "status": "success",
  "data": {
    "id": 1,
    "code": "SUMMER2025",
    "name": "Summer Sale",
    ...
  },
  "message": "Voucher found successfully"
}
```

### 3. Create Voucher
**POST** `/`

Create a new single voucher.

**Request Body (VoucherPayload):**
```json
{
  "code": "SUMMER2024",
  "name": "Summer Sale 2024",
  "type": "PERCENTAGE",
  "value_type": "PERCENTAGE",
  "percent": 15,
  "valid_from": "2024-06-01T00:00:00Z",
  "valid_until": "2024-08-31T23:59:59Z",
  "status": "DRAFT",
  "is_sponsored": false
}
```

**Required Fields:**
- `code`, `name`, `type`, `value_type`, `valid_from`, `valid_until`.

**Response:**
```json
{
  "status": "created",
  "data": { ... },
  "message": "Voucher created successfully"
}
```

### 4. Update Voucher
**PUT** `/:id`

Update an existing voucher. Only provided fields will be updated.

**Parameters:**
- `id` (number): Voucher ID.

**Request Body:**
Partial `VoucherPayload` (see Create Voucher).

**Response:**
```json
{
  "status": "success",
  "data": { ... },
  "message": "Voucher updated successfully"
}
```

### 5. Delete Voucher
**DELETE** `/:id`

Soft delete a voucher (sets `is_deleted` to true and `is_active` to false).

**Parameters:**
- `id` (number): Voucher ID.

**Response:**
```json
{
  "status": "success",
  "message": "Voucher deleted successfully"
}
```

### 6. Validate Voucher
**POST** `/validate`

Validate a voucher code against cart items or transaction details.

**Request Body:**
```json
{
  "code": "SUMMER2024",
  "channel_type_id": "uuid",
  "amount": 100.00,
  "items": [
    { "product_id": 101, "quantity": 1, "price": 50.00 }
  ]
}
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "valid": true,
    "message": "Voucher is valid",
    "voucher": { ... }
  },
  "message": "Voucher validated successfully"
}
```

### 7. Redeem Voucher
**POST** `/redeem`

Redeem a voucher for a specific transaction.

**Request Body:**
```json
{
  "voucher_id": 1,
  "transaction_id": "uuid",
  "channel_type_id": "uuid",
  "amount": 15.00
}
```

**Response:**
```json
{
  "status": "success",
  "data": { ... }, // Redemption record
  "message": "Voucher redeemed successfully"
}
```

### 8. Bulk Create Vouchers
**POST** `/bulk`

Create multiple unique vouchers in batches.

**Request Body:**
```json
{
  "prefix": "CORP",
  "sets": [
    {
      "count": 50,
      "config": {
        "name": "Corporate Gift",
        "type": "FIXED_AMOUNT",
        "value_type": "FIXED_AMOUNT",
        "discount_amount": 500,
        "valid_from": "...",
        "valid_until": "..."
        ...
      }
    }
  ]
}
```

**Response:**
```json
{
  "status": "created",
  "data": {
    "bulk_id": "uuid",
    "total_created": 50,
    "vouchers": [ ... ]
  },
  "message": "Bulk vouchers created successfully"
}
```

### 9. Bulk Operations
- **GET** `/bulk`: Get summary of bulk groups.
- **GET** `/bulk/:bulkId`: Get all vouchers in a bulk group.
- **PUT** `/bulk/:bulkId`: Update all vouchers in a bulk group.
- **DELETE** `/bulk/:bulkId`: Delete (soft) all vouchers in a bulk group.

## Implementation Notes
- **Decimal Handling**: Monetary values (`discount_amount`, `percent`, etc.) are handled as Decimals but passed as strings/numbers in the API. The response handles them as standard JSON numbers or strings depending on serialization.
- **Validation**:
  - `validationVoucher` endpoint currently checks for code existence and deletion status. **TODO**: Logic for date/time validity, usage limits, and product restrictions needs to be implemented in `VoucherService.validateVoucher`.
