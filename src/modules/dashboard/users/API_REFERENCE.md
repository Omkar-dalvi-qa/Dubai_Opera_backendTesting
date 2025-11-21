# Users API Reference

## Base URL
```
/api/v1/users
```

---

## Endpoints

### 1. Get All Users
**GET** `/api/v1/users`

Retrieves a list of users with pagination, filtering, searching, and sorting capabilities.

#### Query Parameters

##### Pagination Parameters
| Parameter | Type | Default | Description | Example |
|-----------|------|---------|-------------|---------|
| `page` | number | `1` | Page number (minimum: 1) | `?page=2` |
| `limit` | number | `10` | Number of items per page (1-100) | `?limit=20` |
| `is_all` | string | `false` | Return all users without pagination (`"true"` or `"false"`) | `?is_all=true` |
| `is_limited` | string | `false` | Return limited fields only (`"true"` or `"false"`) | `?is_limited=true` |

##### Search Parameters
| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `search` | string | Search across multiple fields (username, email, mobile, first_name, last_name). Case-insensitive partial match. | `?search=john` |

**Search Fields:**
- `username`
- `email`
- `mobile`
- `first_name`
- `last_name`

##### Filter Parameters
| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `is_active` | string | Filter by active status. Accepts: `"true"`, `"false"`, `"1"`, `"0"`, or comma-separated values for multiple values. | `?is_active=true` or `?is_active=true,false` |
| `organization_id` | string (UUID) | Filter by organization ID. Accepts UUID or comma-separated UUIDs for multiple values. | `?organization_id=123e4567-e89b-12d3-a456-426614174000` |
| `created_at_min` | date | Filter users created on or after this date. | `?created_at_min=2024-01-01` |
| `created_at_max` | date | Filter users created on or before this date. | `?created_at_max=2024-12-31` |

**Filter Field Types:**
- **Boolean filters**: Accept `"true"`, `"false"`, `"1"`, `"0"`, or comma-separated values
- **String filters**: Accept exact match or comma-separated values for multiple matches
- **Date filters**: Use `_min` suffix for "greater than or equal" and `_max` suffix for "less than or equal"
- **Null values**: Pass `"null"` as string to filter for null values

**Advanced Filter Options:**
- **Multiple values**: Use comma-separated values (e.g., `?is_active=true,false`)
- **Range queries**: Use `_min` and `_max` suffixes for date/number ranges
- **Null filtering**: Pass `"null"` as string value to filter for null fields

##### Sort Parameters
| Parameter | Type | Default | Description | Example |
|-----------|------|---------|-------------|---------|
| `sort` | string | `created_at:desc` | Sort field and order. Format: `field:order`. Multiple sorts supported with comma separation. | `?sort=username:asc` or `?sort=created_at:desc,username:asc` |

**Available Sort Fields:**
- `created_at` (asc/desc)
- `updated_at` (asc/desc)
- `username` (asc/desc)
- `email` (asc/desc)
- `mobile` (asc/desc)
- `first_name` (asc/desc)
- `last_name` (asc/desc)

**Sort Format:**
- Single sort: `field:order` (e.g., `username:asc`)
- Multiple sorts: `field1:order1,field2:order2` (e.g., `created_at:desc,username:asc`)
- Order values: `asc` or `desc` (defaults to `asc` if not specified)

#### Example Requests

**Basic pagination:**
```
GET /api/v1/users?page=1&limit=10
```

**Search with filters:**
```
GET /api/v1/users?search=john&is_active=true&organization_id=123e4567-e89b-12d3-a456-426614174000
```

**Date range filter:**
```
GET /api/v1/users?created_at_min=2024-01-01&created_at_max=2024-12-31
```

**Multiple filters:**
```
GET /api/v1/users?is_active=true,false&organization_id=uuid1,uuid2
```

**Sorting:**
```
GET /api/v1/users?sort=username:asc
```

**Multiple sorts:**
```
GET /api/v1/users?sort=created_at:desc,username:asc
```

**Get all users (no pagination):**
```
GET /api/v1/users?is_all=true
```

**Limited fields:**
```
GET /api/v1/users?is_limited=true
```

**Complex query:**
```
GET /api/v1/users?page=1&limit=20&search=john&is_active=true&organization_id=123e4567-e89b-12d3-a456-426614174000&created_at_min=2024-01-01&sort=created_at:desc,username:asc
```

#### Response Format

**Paginated Response (when `is_all=false`):**
```json
{
  "success": true,
  "data": {
    "pageHeader": {
      "title": "Users",
      "key": "users",
      "showSearch": true,
      "showAdd": true,
      "addType": "page",
      "showDateRangeFilter": false,
      "filterBy": [...]
    },
    "tableHeader": [...],
    "data": [
      {
        "id": "uuid",
        "username": "john_doe",
        "email": "john@example.com",
        "mobile": "1234567890",
        "first_name": "John",
        "last_name": "Doe",
        "organization_id": "uuid",
        "is_active": true,
        "created_at": "2024-01-01T00:00:00.000Z",
        "updated_at": "2024-01-01T00:00:00.000Z",
        "role": "user"
      }
    ]
  },
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10
  },
  "message": "Users fetched successfully"
}
```

**All Users Response (when `is_all=true`):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "username": "john_doe",
      ...
    }
  ],
  "message": "Users fetched successfully"
}
```

---

### 2. Get User by ID
**GET** `/api/v1/users/:id`

Retrieves a single user by ID.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string (UUID) | Yes | User ID (UUID v4) |

#### Example Request
```
GET /api/v1/users/123e4567-e89b-12d3-a456-426614174000
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "pageHeader": {
      "title": "User",
      "key": "user"
    },
    "formFields": [...],
    "values": {
      "id": "uuid",
      "username": "john_doe",
      "email": "john@example.com",
      "mobile": "1234567890",
      "first_name": "John",
      "last_name": "Doe",
      "is_active": true,
      ...
    }
  },
  "message": "User found successfully"
}
```

**Special Case:** Use `id=new` to get form structure for creating a new user.

---

### 3. Create User
**POST** `/api/v1/users`

Creates a new user.

#### Request Body
| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `organization_id` | string (UUID) | Yes | Organization ID | UUID v4 |
| `role_id` | string (UUID) | Yes | Role ID | UUID v4 |
| `username` | string | Yes | Username | 3-50 characters |
| `password` | string | Yes | Password | 8-128 characters |
| `password_confirm` | string | Yes | Password confirmation | Must match `password` |
| `email` | string | No | Email address | Valid email format |
| `mobile` | string | No | Mobile number | Valid phone format |
| `first_name` | string | No | First name | Max 100 characters |
| `last_name` | string | No | Last name | Max 100 characters |
| `business_unit_id` | string (UUID) | No | Business unit ID | UUID v4 or null |
| `location_id` | string (UUID) | No | Location ID | UUID v4 or null |
| `sub_location_id` | string (UUID) | No | Sub-location ID | UUID v4 or null |
| `is_verified` | boolean | No | Verification status | Default: `false` |
| `is_active` | boolean | No | Active status | Default: `true` |
| `meta` | object | No | Additional metadata | JSON object or null |

#### Example Request
```json
POST /api/v1/users
{
  "organization_id": "123e4567-e89b-12d3-a456-426614174000",
  "role_id": "123e4567-e89b-12d3-a456-426614174001",
  "username": "john_doe",
  "password": "SecurePass123!",
  "password_confirm": "SecurePass123!",
  "email": "john@example.com",
  "mobile": "1234567890",
  "first_name": "John",
  "last_name": "Doe",
  "is_active": true,
  "is_verified": false
}
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "username": "john_doe",
    "email": "john@example.com",
    "mobile": "1234567890",
    "first_name": "John",
    "last_name": "Doe",
    "organization_id": "uuid",
    "is_active": true,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z",
    "role": "user"
  },
  "message": "User created successfully"
}
```

---

### 4. Update User
**PUT** `/api/v1/users/:id`

Updates an existing user.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string (UUID) | Yes | User ID (UUID v4) |

#### Request Body
All fields are optional, but at least one field must be provided.

| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `organization_id` | string (UUID) | No | Organization ID | UUID v4 |
| `role_id` | string (UUID) | No | Role ID | UUID v4 |
| `username` | string | No | Username | 3-50 characters |
| `password` | string | No | Password | 8-128 characters (requires `password_confirm`) |
| `password_confirm` | string | Conditional | Password confirmation | Required if `password` is provided, must match `password` |
| `email` | string | No | Email address | Valid email format |
| `mobile` | string | No | Mobile number | Valid phone format |
| `first_name` | string | No | First name | Max 100 characters |
| `last_name` | string | No | Last name | Max 100 characters |
| `business_unit_id` | string (UUID) | No | Business unit ID | UUID v4 or null |
| `location_id` | string (UUID) | No | Location ID | UUID v4 or null |
| `sub_location_id` | string (UUID) | No | Sub-location ID | UUID v4 or null |
| `is_verified` | boolean | No | Verification status | - |
| `is_active` | boolean | No | Active status | - |
| `meta` | object | No | Additional metadata | JSON object or null |

#### Example Request
```json
PUT /api/v1/users/123e4567-e89b-12d3-a456-426614174000
{
  "first_name": "Jane",
  "is_active": false
}
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "username": "john_doe",
    "email": "john@example.com",
    "mobile": "1234567890",
    "first_name": "Jane",
    "last_name": "Doe",
    "organization_id": "uuid",
    "is_active": false,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-02T00:00:00.000Z",
    ...
  },
  "message": "User updated successfully"
}
```

---

### 5. Delete User
**DELETE** `/api/v1/users/:id`

Soft deletes a user (sets `is_deleted=true` and `is_active=false`).

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string (UUID) | Yes | User ID (UUID v4) |

#### Example Request
```
DELETE /api/v1/users/123e4567-e89b-12d3-a456-426614174000
```

#### Response Format
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "username": "john_doe",
    "email": "john@example.com",
    "is_deleted": true,
    "is_active": false,
    ...
  },
  "message": "User deleted successfully"
}
```

---

## Query Builder Features

The Users API uses a flexible query builder that supports:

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
- **Limited fields**: Use `is_limited=true` to return only `id` and `username`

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
- `404` - Not Found (user not found)
- `500` - Internal Server Error

---

## Notes

1. All timestamps are in ISO 8601 format (UTC)
2. Password fields are never returned in responses
3. Soft-deleted users (`is_deleted=true`) are automatically excluded from queries
4. UUIDs must be in UUID v4 format
5. Boolean query parameters accept: `"true"`, `"false"`, `"1"`, `"0"`
6. Date filters accept ISO 8601 date strings or any valid date format
7. Search is case-insensitive and performs partial matching
8. Multiple filter values use comma separation (e.g., `?is_active=true,false`)

