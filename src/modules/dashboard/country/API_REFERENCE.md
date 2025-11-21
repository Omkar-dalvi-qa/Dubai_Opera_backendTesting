# Countries API Reference

## Base URL
```
/api/v1/country
```

---

## Endpoints

### 1. Get All Countries
**GET** `/api/v1/country`

Retrieves a list of countries with pagination, filtering, searching, and sorting capabilities.

#### Query Parameters

##### Pagination Parameters
| Parameter | Type | Default | Description | Example |
|-----------|------|---------|-------------|---------|
| `page` | number | `1` | Page number (minimum: 1) | `?page=2` |
| `limit` | number | `10` | Number of items per page (1-100) | `?limit=20` |
| `is_all` | string | `false` | Return all countries without pagination (`"true"` or `"false"`) | `?is_all=true` |
| `is_limited` | string | `false` | Return limited fields only (`"true"` or `"false"`) | `?is_limited=true` |

##### Search Parameters
| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `search` | string | Search across multiple fields (name, code, iso_code). Case-insensitive partial match. | `?search=united` |

**Search Fields:**
- `name`
- `code`
- `iso_code`

##### Filter Parameters
| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `is_active` | string | Filter by active status. Accepts: `"true"`, `"false"`, `"1"`, `"0"`, or comma-separated values for multiple values. | `?is_active=true` or `?is_active=true,false` |
| `created_at_min` | date | Filter countries created on or after this date. | `?created_at_min=2024-01-01` |
| `created_at_max` | date | Filter countries created on or before this date. | `?created_at_max=2024-12-31` |

**Filter Field Types:**
- **Boolean filters**: Accept `"true"`, `"false"`, `"1"`, `"0"`, or comma-separated values
- **Date filters**: Use `_min` suffix for "greater than or equal" and `_max` suffix for "less than or equal"
- **Null values**: Pass `"null"` as string to filter for null values

**Advanced Filter Options:**
- **Multiple values**: Use comma-separated values (e.g., `?is_active=true,false`)
- **Range queries**: Use `_min` and `_max` suffixes for date/number ranges
- **Null filtering**: Pass `"null"` as string value to filter for null fields

##### Sort Parameters
| Parameter | Type | Default | Description | Example |
|-----------|------|---------|-------------|---------|
| `sort` | string | `created_at:desc` | Sort field and order. Format: `field:order`. Multiple sorts supported with comma separation. | `?sort=name:asc` or `?sort=created_at:desc,name:asc` |

**Available Sort Fields:**
- `created_at` (asc/desc)
- `updated_at` (asc/desc)
- `name` (asc/desc)
- `code` (asc/desc)

**Sort Format:**
- Single sort: `field:order` (e.g., `name:asc`)
- Multiple sorts: `field1:order1,field2:order2` (e.g., `created_at:desc,name:asc`)
- Order values: `asc` or `desc` (defaults to `asc` if not specified)

#### Example Requests

**Basic pagination:**
```
GET /api/v1/country?page=1&limit=10
```

**Search with filters:**
```
GET /api/v1/country?search=united&is_active=true
```

**Date range filter:**
```
GET /api/v1/country?created_at_min=2024-01-01&created_at_max=2024-12-31
```

**Multiple filters:**
```
GET /api/v1/country?is_active=true,false
```

**Sorting:**
```
GET /api/v1/country?sort=name:asc
```

**Multiple sorts:**
```
GET /api/v1/country?sort=created_at:desc,name:asc
```

**Get all countries (no pagination):**
```
GET /api/v1/country?is_all=true
```

**Limited fields:**
```
GET /api/v1/country?is_limited=true
```

**Complex query:**
```
GET /api/v1/country?page=1&limit=20&search=united&is_active=true&created_at_min=2024-01-01&sort=created_at:desc,name:asc
```

#### Response Format

**Paginated Response (when `is_all=false`):**
```json
{
  "success": true,
  "data": {
    "pageHeader": {
      "title": "Countries",
      "key": "countries",
      "showSearch": true,
      "showAdd": true,
      "addType": "page",
      "showDateRangeFilter": false,
      "filterBy": [
        {
          "key": "is_active",
          "label": "Active",
          "type": "boolean",
          "options": [
            {
              "label": "Active",
              "value": true
            },
            {
              "label": "Inactive",
              "value": false
            }
          ]
        }
      ]
    },
    "tableHeader": [
      {
        "key": "name",
        "title": "Name",
        "type": "text",
        "width": 200,
        "sortable": true
      },
      {
        "key": "code",
        "title": "Code",
        "type": "text",
        "width": 100,
        "sortable": true
      },
      {
        "key": "iso_code",
        "title": "ISO Code",
        "type": "text",
        "width": 100,
        "sortable": false
      },
      {
        "key": "is_active",
        "title": "Active",
        "type": "boolean",
        "width": 100,
        "sortable": true
      },
      {
        "key": "created_at",
        "title": "Created At",
        "type": "date",
        "width": 150,
        "sortable": true
      },
      {
        "key": "updated_at",
        "title": "Updated At",
        "type": "date",
        "width": 150,
        "sortable": true
      }
    ],
    "data": [
      {
        "id": "uuid",
        "name": "United States",
        "code": "US",
        "iso_code": "USA",
        "is_active": true,
        "created_at": "2024-01-01T00:00:00.000Z",
        "updated_at": "2024-01-01T00:00:00.000Z"
      }
    ]
  },
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10
  },
  "message": "Countries fetched successfully"
}
```

**All Countries Response (when `is_all=true`):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "United States",
      "code": "US",
      "iso_code": "USA",
      "is_active": true,
      "created_at": "2024-01-01T00:00:00.000Z",
      "updated_at": "2024-01-01T00:00:00.000Z"
    }
  ],
  "message": "Countries fetched successfully"
}
```

---

### 2. Get Country by ID
**GET** `/api/v1/country/:id`

Retrieves a single country by ID.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string (UUID) | Yes | Country ID (UUID v4) |

#### Example Request
```
GET /api/v1/country/123e4567-e89b-12d3-a456-426614174000
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "pageHeader": {
      "title": "Country",
      "key": "country"
    },
    "formFields": [
      {
        "key": "name",
        "label": "Name",
        "type": "text",
        "required": true
      },
      {
        "key": "code",
        "label": "Code",
        "type": "text",
        "required": true
      },
      {
        "key": "iso_code",
        "label": "ISO Code",
        "type": "text",
        "required": false
      },
      {
        "key": "is_active",
        "label": "Status",
        "type": "switch",
        "required": true
      }
    ],
    "values": {
      "id": "uuid",
      "name": "United States",
      "code": "US",
      "iso_code": "USA",
      "is_active": true,
      "created_at": "2024-01-01T00:00:00.000Z",
      "updated_at": "2024-01-01T00:00:00.000Z"
    }
  },
  "message": "Country found successfully"
}
```

**Special Case:** Use `id=new` to get form structure for creating a new country.

---

### 3. Create Country
**POST** `/api/v1/country`

Creates a new country.

#### Request Body
| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `name` | string | Yes | Country name | 2-255 characters |
| `code` | string | Yes | Country code | 2-10 characters, must be unique |
| `iso_code` | string | No | ISO country code | Max 10 characters, nullable |
| `is_active` | boolean | No | Active status | Default: `true` |

#### Example Request
```json
POST /api/v1/country
{
  "name": "United States",
  "code": "US",
  "iso_code": "USA",
  "is_active": true
}
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "United States",
    "code": "US",
    "iso_code": "USA",
    "is_active": true,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z"
  },
  "message": "Country created successfully"
}
```

**Validation Rules:**
- `name` must be unique (case-sensitive)
- `code` must be unique (case-sensitive)
- If `iso_code` is provided, it can be null or empty string (will be converted to null)

---

### 4. Update Country
**PUT** `/api/v1/country/:id`

Updates an existing country.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string (UUID) | Yes | Country ID (UUID v4) |

#### Request Body
All fields are optional, but at least one field must be provided.

| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `name` | string | No | Country name | 2-255 characters, must be unique if changed |
| `code` | string | No | Country code | 2-10 characters, must be unique if changed |
| `iso_code` | string | No | ISO country code | Max 10 characters, nullable |
| `is_active` | boolean | No | Active status | - |

#### Example Request
```json
PUT /api/v1/country/123e4567-e89b-12d3-a456-426614174000
{
  "name": "United States of America",
  "is_active": false
}
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "United States of America",
    "code": "US",
    "iso_code": "USA",
    "is_active": false,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-02T00:00:00.000Z"
  },
  "message": "Country updated successfully"
}
```

**Validation Rules:**
- If `name` is changed, it must be unique (case-sensitive)
- If `code` is changed, it must be unique (case-sensitive)
- At least one field must be provided for update

---

### 5. Delete Country
**DELETE** `/api/v1/country/:id`

Soft deletes a country (sets `is_deleted=true` and `is_active=false`).

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string (UUID) | Yes | Country ID (UUID v4) |

#### Example Request
```
DELETE /api/v1/country/123e4567-e89b-12d3-a456-426614174000
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "United States",
    "code": "US",
    "iso_code": "USA",
    "is_active": false,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-02T00:00:00.000Z"
  },
  "message": "Country deleted successfully"
}
```

---

## Query Builder Features

The Countries API uses a flexible query builder that supports:

### 1. Search
- **Case-insensitive** partial matching
- Searches across multiple fields simultaneously
- Uses `OR` logic (matches if any field contains the search term)

### 2. Filters
- **Exact match**: Single value filtering
- **Multiple values**: Comma-separated values (uses `IN` operator)
- **Range queries**: `_min` and `_max` suffixes for date/number ranges
- **Null filtering**: Pass `"null"` as string to filter for null values
- **Type conversion**: Automatic conversion for boolean, number, and date types

### 3. Sorting
- **Single field**: `field:order`
- **Multiple fields**: Comma-separated `field1:order1,field2:order2`
- **Default sort**: `created_at:desc` if no sort specified

### 4. Pagination
- **Page-based**: Uses `page` and `limit` parameters
- **Get all**: Use `is_all=true` to bypass pagination
- **Limited fields**: Use `is_limited=true` to return only `id`, `name`, and `code`

---

## Error Responses

All endpoints return errors in the following format:

```json
{
  "success": false,
  "message": "Error message here",
  "errors": [
    {
      "field": "field_name",
      "message": "Validation error message"
    }
  ]
}
```

### Common Error Codes
- `400` - Bad Request (validation errors)
- `404` - Not Found (country not found)
- `500` - Internal Server Error

### Common Error Messages
- `"Country not found"` - Country with the specified ID does not exist or is deleted
- `"Country already exists"` - Country with the same code already exists (on create)
- `"Country with the same code already exists"` - Country code is already in use (on update)
- `"Country with the same name already exists"` - Country name is already in use (on update)

---

## Notes

1. All timestamps are in ISO 8601 format (UTC)
2. Soft-deleted countries (`is_deleted=true`) are automatically excluded from queries
3. UUIDs must be in UUID v4 format
4. Boolean query parameters accept: `"true"`, `"false"`, `"1"`, `"0"`
5. Date filters accept ISO 8601 date strings or any valid date format
6. Search is case-insensitive and performs partial matching
7. Multiple filter values use comma separation (e.g., `?is_active=true,false`)
8. Country `code` and `name` must be unique (case-sensitive)
9. `iso_code` is optional and can be null or empty string
10. When updating, at least one field must be provided

