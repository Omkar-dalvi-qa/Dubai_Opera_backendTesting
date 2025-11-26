# API Architecture Documentation

## Get User Menus

### Endpoint
```
GET /menus/
```

### Overview
Retrieves the menu structure for the authenticated user based on their role, business unit, and organization. The endpoint returns menus grouped by menu groups, with translations applied based on the requested locale. Menus include permissions (read, create, update, delete) and can have nested children menus.

---

## Authentication
- **Required**: Yes
- **Middleware**: `verifyUserToken`
- **Token Location**: Authorization header (Bearer token)

---

## Request

### HTTP Method
```
GET
```

### Route
```
/menus/
```

### Query Parameters

| Parameter | Type   | Required | Default | Description                                    |
|-----------|--------|----------|---------|------------------------------------------------|
| `lang`    | string | No       | `'en'`  | Language code for menu translations (e.g., 'en', 'es', 'fr') |

### Request Headers

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

### Request Example

```bash
# Using curl
curl -X GET "https://api.example.com/menus/?lang=en" \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json"

# Using fetch
fetch('https://api.example.com/menus/?lang=en', {
  method: 'GET',
  headers: {
    'Authorization': 'Bearer <access_token>',
    'Content-Type': 'application/json'
  }
})
```

---

## Response

### Success Response

#### Status Code
```
200 OK
```

#### Response Type
```typescript
ApiResponse<MenuGroup[]>
```

#### Response Structure

```typescript
interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  timestamp: string;
}

interface MenuGroup {
  name: string;              // Translated menu group name
  description: string;       // Menu group description
  sort_order: number;        // Sort order for menu group display
  menus: Menu[];            // Array of menus in this group
}

interface Menu {
  key: string | null;        // Menu path/key identifier
  label: string;             // Translated menu label
  icon: string;              // Icon identifier/name
  sort_order: number;        // Sort order for menu display
  permissions: {
    is_allowed: boolean;     // Whether menu access is allowed
    read: boolean;           // Read permission
    create: boolean;         // Create permission
    update: boolean;         // Update permission
    delete: boolean;         // Delete permission
  };
  children?: Menu[];         // Optional nested child menus
}
```

#### Response Example

```json
{
  "success": true,
  "message": "Menus fetched successfully",
  "data": [
    {
      "name": "Customers & Reservations",
      "description": "Customer and reservation management",
      "sort_order": 1,
      "menus": [
        {
          "key": "/customers",
          "label": "Customers",
          "icon": "Users",
          "sort_order": 1,
          "permissions": {
            "is_allowed": true,
            "read": true,
            "create": true,
            "update": true,
            "delete": false
          }
        },
        {
          "key": "/reservations",
          "label": "Reservations",
          "icon": "Calendar",
          "sort_order": 2,
          "permissions": {
            "is_allowed": true,
            "read": true,
            "create": true,
            "update": true,
            "delete": true
          },
          "children": [
            {
              "key": "/reservations/pending",
              "label": "Pending Reservations",
              "icon": "Clock",
              "sort_order": 1,
              "permissions": {
                "is_allowed": true,
                "read": true,
                "create": false,
                "update": true,
                "delete": false
              }
            }
          ]
        }
      ]
    },
    {
      "name": "Tickets & Access",
      "description": "Ticket and access management",
      "sort_order": 2,
      "menus": [
        {
          "key": "/tickets",
          "label": "Tickets",
          "icon": "Ticket",
          "sort_order": 1,
          "permissions": {
            "is_allowed": true,
            "read": true,
            "create": true,
            "update": true,
            "delete": true
          }
        }
      ]
    }
  ],
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Error Responses

### 400 Bad Request

```json
{
  "success": false,
  "message": "Business unit is required",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Occurs when**: User does not have a business unit assigned in their data scope.

---

### 401 Unauthorized

```json
{
  "success": false,
  "message": "Unauthorized",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Occurs when**: 
- Invalid or missing authentication token
- Token has expired
- User is not authenticated

---

### 404 Not Found

```json
{
  "success": false,
  "message": "Business unit role not found",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Occurs when**: 
- Business unit role mapper does not exist for the user's business unit and role
- Language not found for the specified locale code

---

### 500 Internal Server Error

```json
{
  "success": false,
  "message": "Internal server error",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Occurs when**: Unexpected server error occurs during processing.

---


### Key Features

- **Role-Based Access**: Different menus are returned based on user role
- **Super Admin Support**: Super admins get access to all menus without business unit restrictions
- **Internationalization**: Menu labels are translated based on the `lang` parameter
- **Hierarchical Structure**: Supports nested menu children
- **Permission Granularity**: Each menu item includes detailed CRUD permissions
- **Sorting**: Menus and groups are sorted by `sort_order` for consistent display

### Database Queries

The endpoint performs the following database operations:

1. **Business Unit Role Mapper Lookup**: Finds the mapping between business unit, organization, and role
2. **Menu Retrieval**: Fetches active parent menus with their children
3. **Role Menu Access**: Retrieves permission settings for each menu
4. **Language Translation**: Fetches translations for menu labels and group names
5. **Menu Group Information**: Retrieves menu group metadata (name, description, sort_order)

---

## TypeScript Types

### Import Paths

```typescript
import { MenuGroup, Menu } from '@/types';
import { ApiResponse } from '@/middleware/response';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
```

### Full Type Definitions

```typescript
// Response Type
type GetUserMenusResponse = ApiResponse<MenuGroup[]>;

// Menu Group Type
type MenuGroup = {
  name: string;
  description: string;
  sort_order: number;
  menus: Menu[];
};

// Menu Type
type Menu = {
  key: string | null;
  label: string;
  icon: string;
  sort_order: number;
  parent_id?: string;
  permissions: {
    is_allowed: boolean;
    read: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
  };
  children?: Menu[];
};

// API Response Wrapper
interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  timestamp: string;
}
```

---

## Usage Examples

### JavaScript/TypeScript

```typescript
// Using fetch
async function getUserMenus(locale: string = 'en'): Promise<MenuGroup[]> {
  const response = await fetch(`/menus/?lang=${locale}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch menus');
  }

  const result: ApiResponse<MenuGroup[]> = await response.json();
  return result.data || [];
}

// Usage
const menus = await getUserMenus('en');
menus.forEach(group => {
  console.log(`Group: ${group.name}`);
  group.menus.forEach(menu => {
    console.log(`  - ${menu.label} (${menu.key})`);
  });
});
```

### React Hook Example

```typescript
import { useState, useEffect } from 'react';
import { MenuGroup } from '@/types';

function useUserMenus(locale: string = 'en') {
  const [menus, setMenus] = useState<MenuGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchMenus() {
      try {
        setLoading(true);
        const response = await fetch(`/menus/?lang=${locale}`, {
          headers: {
            'Authorization': `Bearer ${getAccessToken()}`,
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch menus');
        }

        const result = await response.json();
        setMenus(result.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    fetchMenus();
  }, [locale]);

  return { menus, loading, error };
}
```

---



