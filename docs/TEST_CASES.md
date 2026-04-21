# Backend API Test Cases

## Overview
This document contains comprehensive test cases for manual and automated testing of the Nuvio Events backend API. These test cases cover the following modules:
1. **Products** - Product management
2. **Pricing Rules** - Dynamic pricing configuration
3. **Access Control (Roles)** - Role-based access control
4. **Scheduler** - Schedule creation and management

## Prerequisites

### Authentication
All endpoints (except login) require authentication. First, obtain a JWT token:

```bash
# Login to get authentication token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "password123"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "email": "admin@example.com",
      "name": "Admin User"
    }
  }
}
```

Save the token for subsequent requests:
```bash
export TOKEN="your_jwt_token_here"
```

---

## 1. Product Module Test Cases

### Base URL: `/api/v1/dashboard/products`

### TC-PROD-001: Get All Products
**Description:** Retrieve a paginated list of all products

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/products?page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Default pagination | None | 200 | Returns first 10 products |
| Custom pagination | `page=2&limit=5` | 200 | Returns 5 products from page 2 |
| Search by name | `search=ticket` | 200 | Returns products matching "ticket" |
| Filter by type | `product_type=SINGLE` | 200 | Returns only SINGLE products |
| Filter by status | `status=PUBLISHED` | 200 | Returns only PUBLISHED products |
| Sort ascending | `sortBy=name&sortOrder=asc` | 200 | Products sorted A-Z |
| Sort descending | `sortBy=created_at&sortOrder=desc` | 200 | Newest first |
| Get all (no pagination) | `is_all=true` | 200 | Returns all products |
| Invalid page | `page=-1` | 400 | Validation error |
| Invalid limit | `limit=1000` | 400 | Limit exceeds max (100) |

---

### TC-PROD-002: Get Product by ID
**Description:** Retrieve a single product by ID

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/products/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Product ID | Expected Status | Expected Behavior |
|----------|------------|-----------------|-------------------|
| Valid ID | 1 | 200 | Returns product details |
| Non-existent ID | 99999 | 404 | Product not found error |
| Invalid ID (string) | "abc" | 400 | Validation error |
| Invalid ID (negative) | -1 | 400 | Validation error |
| Invalid ID (zero) | 0 | 400 | Validation error |

---

### TC-PROD-003: Create Product
**Description:** Create a new product

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/products" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Product",
    "description": "This is a test product description",
    "shortDescription": "Test product",
    "product_type": "SINGLE",
    "status": "DRAFT",
    "is_tax_inclusive": true,
    "base_price_card_id": 1,
    "categories": [1, 2],
    "addons": [1],
    "attributes": [1],
    "product_time_slots": [1, 2, 3],
    "distribution_channel": [
      {
        "business_unit_id": 1,
        "location_id": 1,
        "sub_location_id": null
      }
    ],
    "product_prices": [
      {
        "sale_channel_id": 1,
        "price_card_id": 1,
        "is_active": true
      }
    ],
    "access_rules": [
      {
        "rule_type": "DATE_RANGE",
        "priority": 1,
        "is_blocking_rule": false,
        "valid_from": "2025-01-01",
        "valid_to": "2025-12-31"
      }
    ]
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Valid minimal product | `{"name": "Test"}` | 201 | Product created with defaults |
| Valid full product | Full payload above | 201 | Product created with all fields |
| Missing name | `{}` | 400 | "name is required" |
| Name too long | `{"name": "a"*256}` | 400 | Name exceeds max length |
| Invalid product_type | `{"name": "Test", "product_type": "INVALID"}` | 400 | Invalid product_type |
| Invalid status | `{"name": "Test", "status": "INVALID"}` | 400 | Invalid status |
| Invalid business_unit_id | `{"distribution_channel": [{"business_unit_id": "abc"}]}` | 400 | Validation error |
| Bundle without items | `{"name": "Bundle", "product_type": "BUNDLE", "bundle_items": []}` | 201 | Bundle created (items optional) |

**Bundle Product Test:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/products" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Bundle Product",
    "product_type": "BUNDLE",
    "status": "DRAFT",
    "bundle_items": [
      {
        "product_id": 1,
        "quantity": 2,
        "isMandatory": true,
        "discountType": "PERCENT",
        "discountValue": 10
      }
    ]
  }'
```

---

### TC-PROD-004: Update Product
**Description:** Update an existing product

**Request:**
```bash
curl -X PUT "http://localhost:3000/api/v1/dashboard/products/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Product Name",
    "description": "Updated description",
    "status": "PUBLISHED"
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Update name only | `{"name": "New Name"}` | 200 | Only name updated |
| Update status | `{"status": "PUBLISHED"}` | 200 | Status changed |
| Update multiple fields | `{"name": "New", "status": "ARCHIVED"}` | 200 | Both fields updated |
| Empty body | `{}` | 400 | "at least one field required" |
| Invalid product ID | PUT /products/99999 | 404 | Product not found |
| Invalid status value | `{"status": "INVALID"}` | 400 | Validation error |

---

### TC-PROD-005: Delete Product
**Description:** Delete (soft delete) a product

**Request:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/dashboard/products/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Product ID | Expected Status | Expected Behavior |
|----------|------------|-----------------|-------------------|
| Valid deletion | 1 | 200 | Product soft deleted |
| Already deleted | 1 (after delete) | 404 | Not found |
| Non-existent ID | 99999 | 404 | Not found |
| Invalid ID | "abc" | 400 | Validation error |

---

### TC-PROD-006: Get Products by Distribution Channel
**Description:** Get products filtered by business unit

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/products/by-distribution-channel?business_unit_id=1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Valid business unit | `business_unit_id=1` | 200 | Products for that business unit |
| Non-existent business unit | `business_unit_id=99999` | 200 | Empty array |
| Missing business unit | None | 200/400 | Empty or validation error |

---

### TC-PROD-007: Get Bundle Items
**Description:** Get available items for bundle products

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/products/bundle-items" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

---

### TC-PROD-008: Get Product Time Slots
**Description:** Get all available time slot ranges

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/products/time-slots" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

---

## 2. Pricing Rules Module Test Cases

### Base URL: `/api/v1/dashboard/pricing-rules`

### TC-PR-001: Get All Pricing Rules
**Description:** Retrieve all pricing rules

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/pricing-rules?page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Default pagination | None | 200 | Returns paginated results |
| Search by name | `search=weekend` | 200 | Rules matching search |
| Get all | `is_all=true` | 200 | All rules without pagination |
| Limited fields | `is_limited=true` | 200 | Returns limited data |

---

### TC-PR-002: Get Pricing Rule by ID
**Description:** Get a specific pricing rule

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/pricing-rules/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | ID | Expected Status | Expected Behavior |
|----------|-----|-----------------|-------------------|
| Valid ID | 1 | 200 | Returns rule details |
| Non-existent ID | 99999 | 404 | Not found |
| Invalid ID | "abc" | 400 | Validation error |

---

### TC-PR-003: Create Pricing Rule - DATE_RANGE Type
**Description:** Create a pricing rule for a date range

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/pricing-rules" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Summer Special",
    "description": "Special pricing for summer season",
    "ruleType": "DATE_RANGE",
    "price_card_id": 2,
    "business_unit_id": 1,
    "sale_channel_id": 1,
    "validFrom": "2025-06-01",
    "validTo": "2025-08-31",
    "priority": 10,
    "isStackable": false,
    "isBlocking": false,
    "product_ids": [1, 2, 3]
  }'
```

---

### TC-PR-004: Create Pricing Rule - FIXED_DATE Type
**Description:** Create a pricing rule for specific dates

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/pricing-rules" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Christmas Special",
    "description": "Special pricing for Christmas",
    "ruleType": "FIXED_DATE",
    "price_card_id": 3,
    "business_unit_id": 1,
    "fixed_date": "2025-12-25",
    "priority": 100,
    "isStackable": false,
    "isBlocking": true,
    "product_ids": [1, 2]
  }'
```

---

### TC-PR-005: Create Pricing Rule - TIME_RANGE Type
**Description:** Create a pricing rule for time slots

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/pricing-rules" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Morning Discount",
    "description": "Early bird discount",
    "ruleType": "TIME_RANGE",
    "price_card_id": 2,
    "business_unit_id": 1,
    "time_slot_range_id": 1,
    "priority": 5,
    "product_ids": [1]
  }'
```

---

### TC-PR-006: Create Pricing Rule - DAYS Type
**Description:** Create a pricing rule for specific days of week

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/pricing-rules" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Weekend Special",
    "description": "Weekend pricing",
    "ruleType": "DAYS",
    "price_card_id": 4,
    "business_unit_id": 1,
    "days_of_week": ["SAT", "SUN"],
    "priority": 20,
    "isStackable": true,
    "product_ids": [1, 2, 3]
  }'
```

---

### TC-PR-007: Create Pricing Rule - ALWAYS Type
**Description:** Create a default pricing rule

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/pricing-rules" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Default Pricing",
    "description": "Default base pricing",
    "ruleType": "ALWAYS",
    "price_card_id": 1,
    "business_unit_id": 1,
    "priority": 1,
    "product_ids": [1]
  }'
```

**Test Scenarios for Create:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Valid DATE_RANGE | See TC-PR-003 | 201 | Rule created |
| Valid FIXED_DATE | See TC-PR-004 | 201 | Rule created |
| Valid TIME_RANGE | See TC-PR-005 | 201 | Rule created |
| Valid DAYS | See TC-PR-006 | 201 | Rule created |
| Valid ALWAYS | See TC-PR-007 | 201 | Rule created |
| Missing ruleType | `{"name": "Test"}` | 400 | ruleType required |
| Invalid ruleType | `{"ruleType": "INVALID"}` | 400 | Invalid ruleType |
| Invalid days_of_week | `{"ruleType": "DAYS", "days_of_week": ["INVALID"]}` | 400 | Invalid day code |
| Invalid priority | `{"ruleType": "ALWAYS", "priority": -1}` | 400 | priority must be >= 0 |

---

### TC-PR-008: Update Pricing Rule
**Description:** Update an existing pricing rule

**Request:**
```bash
curl -X PUT "http://localhost:3000/api/v1/dashboard/pricing-rules/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Rule Name",
    "priority": 50,
    "isStackable": true
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Update name | `{"name": "New Name"}` | 200 | Name updated |
| Update priority | `{"priority": 100}` | 200 | Priority updated |
| Update products | `{"product_ids": [1, 2]}` | 200 | Products updated |
| Change rule type | `{"ruleType": "DAYS", "days_of_week": ["MON"]}` | 200 | Type changed |
| Invalid ID | PUT /pricing-rules/99999 | 404 | Not found |

---

### TC-PR-009: Delete Pricing Rule
**Description:** Delete a pricing rule

**Request:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/dashboard/pricing-rules/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | ID | Expected Status | Expected Behavior |
|----------|-----|-----------------|-------------------|
| Valid deletion | 1 | 200 | Rule deleted |
| Non-existent ID | 99999 | 404 | Not found |
| Invalid ID | "abc" | 400 | Validation error |

---

## 3. Access Control (Roles) Module Test Cases

### Base URL: `/api/v1/dashboard/roles`

### TC-ROLE-001: Get All Roles
**Description:** Retrieve all roles

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/roles?page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Default pagination | None | 200 | Returns first 10 roles |
| Custom pagination | `page=2&limit=5` | 200 | Returns 5 roles from page 2 |
| Search by name | `search=admin` | 200 | Returns matching roles |
| Sort by name | `sortBy=name&sortOrder=asc` | 200 | Roles sorted A-Z |
| Filter by organization | `organization_id=1` | 200 | Roles for organization |
| Get all | `is_all=true` | 200 | All roles without pagination |

---

### TC-ROLE-002: Get Role by ID
**Description:** Get a specific role

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/roles/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | ID | Expected Status | Expected Behavior |
|----------|-----|-----------------|-------------------|
| Valid ID | 1 | 200 | Returns role details |
| Non-existent ID | 99999 | 404 | Not found |
| Invalid ID | "abc" | 400 | Validation error |
| Negative ID | -1 | 400 | Validation error |

---

### TC-ROLE-003: Create Role
**Description:** Create a new role

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/roles" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sales Manager",
    "description": "Role for sales team managers",
    "organization_id": 1,
    "is_active": true
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Valid minimal | `{"name": "Test Role"}` | 201 | Role created with defaults |
| Valid full | Full payload above | 201 | Role created with all fields |
| Missing name | `{"description": "Test"}` | 400 | "name is required" |
| Name too short | `{"name": "ab"}` | 400 | "name must be at least 3 characters" |
| Name too long | `{"name": "a".repeat(101)}` | 400 | "name must not exceed 100 characters" |
| Description too long | `{"name": "Test", "description": "a".repeat(256)}` | 400 | "description must not exceed 255 characters" |
| Invalid is_active | `{"name": "Test", "is_active": "yes"}` | 400 | "is_active must be a boolean" |
| Duplicate name | `{"name": "Existing Role"}` | 400/409 | Duplicate error |

---

### TC-ROLE-004: Update Role
**Description:** Update an existing role

**Request:**
```bash
curl -X PUT "http://localhost:3000/api/v1/dashboard/roles/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Role Name",
    "description": "Updated description",
    "is_active": false
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Update name | `{"name": "New Name"}` | 200 | Name updated |
| Update description | `{"description": "New desc"}` | 200 | Description updated |
| Deactivate role | `{"is_active": false}` | 200 | Role deactivated |
| Empty body | `{}` | 400 | "at least one field must be provided" |
| Invalid ID | PUT /roles/99999 | 404 | Not found |
| Clear description | `{"description": ""}` | 200 | Description set to null |

---

### TC-ROLE-005: Delete Role
**Description:** Delete a role

**Request:**
```bash
curl -X DELETE "http://localhost:3000/api/v1/dashboard/roles/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | ID | Expected Status | Expected Behavior |
|----------|-----|-----------------|-------------------|
| Valid deletion | 1 | 200 | Role deleted |
| Role with users | ID with users | 400/409 | Cannot delete role with users |
| Non-existent ID | 99999 | 404 | Not found |
| System role | System role ID | 400/403 | Cannot delete system role |

---

## 4. Scheduler Module Test Cases

### Base URL: `/api/v1/dashboard/scheduler`

### TC-SCHED-001: Get Schedules
**Description:** Get schedules for a business unit

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler?business_unit_id=1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Valid business unit | `business_unit_id=1` | 200 | Returns schedules |
| With date range | `business_unit_id=1&date_from=2025-01-01&date_to=2025-01-31` | 200 | Filtered by date |
| With sale channel | `business_unit_id=1&sale_channel_id=1` | 200 | Filtered by channel |
| With product | `business_unit_id=1&product_id=1` | 200 | Filtered by product |
| Missing business_unit_id | None | 400 | "business_unit_id is required" |
| Invalid business_unit_id | `business_unit_id=abc` | 400 | Validation error |

---

### TC-SCHED-002: Create Schedule
**Description:** Create a new schedule

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/dashboard/scheduler" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "business_unit_id": 1,
    "sale_channel_id": 1,
    "product_id": 1,
    "days_of_week": ["MON", "TUE", "WED", "THU", "FRI"],
    "time_slots": [1, 2, 3],
    "date_from": "2025-01-01",
    "date_to": "2025-01-31"
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Valid weekday schedule | Full payload above | 201 | Schedule created |
| Weekend schedule | `{"days_of_week": ["SAT", "SUN"], ...}` | 201 | Weekend schedule created |
| Single day | `{"days_of_week": ["MON"], ...}` | 201 | Single day schedule |
| All days | `{"days_of_week": ["MON","TUE","WED","THU","FRI","SAT","SUN"]}` | 201 | All days schedule |
| Missing business_unit_id | Without business_unit_id | 400 | Required field missing |
| Missing sale_channel_id | Without sale_channel_id | 400 | Required field missing |
| Missing product_id | Without product_id | 400 | Required field missing |
| Missing days_of_week | Without days_of_week | 400 | Required field missing |
| Empty days_of_week | `{"days_of_week": []}` | 400 | "at least one day must be selected" |
| Invalid day code | `{"days_of_week": ["MONDAY"]}` | 400 | Invalid day code |
| Missing time_slots | Without time_slots | 400 | Required field missing |
| Empty time_slots | `{"time_slots": []}` | 400 | "at least one time slot must be selected" |
| Missing date_from | Without date_from | 400 | Required field missing |
| Missing date_to | Without date_to | 400 | Required field missing |
| Invalid date format | `{"date_from": "01-01-2025"}` | 400 | Invalid date format |
| date_to before date_from | `{"date_from": "2025-01-31", "date_to": "2025-01-01"}` | 400 | Invalid date range |
| With pricing_rule_id | `{...payload, "pricing_rule_id": 1}` | 201 | Schedule with pricing rule |

---

### TC-SCHED-003: Get Product Time Slots
**Description:** Get time slots for a product

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler/products/1/time-slots" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Product ID | Expected Status | Expected Behavior |
|----------|------------|-----------------|-------------------|
| Valid product | 1 | 200 | Returns time slots |
| Non-existent product | 99999 | 404 | Not found |
| Invalid product ID | "abc" | 400 | Validation error |

---

### TC-SCHED-004: Get Product Price Card
**Description:** Get price card for a product based on sale channel

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler/products/1/price-card?sale_channel_id=1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Valid request | `sale_channel_id=1` | 200 | Returns price card |
| With time slot | `sale_channel_id=1&time_slot_id=1` | 200 | Price card for time slot |
| With date | `sale_channel_id=1&date=2025-06-15` | 200 | Price card for date |
| Full params | `sale_channel_id=1&time_slot_id=1&date=2025-06-15` | 200 | Most specific price card |
| Missing sale_channel_id | None | 400 | Required field missing |

---

### TC-SCHED-005: Update Product Price Card
**Description:** Update price card for a product

**Request:**
```bash
curl -X PUT "http://localhost:3000/api/v1/dashboard/scheduler/products/1/price-card" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sale_channel_id": 1,
    "price_card_id": 2,
    "time_slot_id": 1,
    "date": "2025-06-15"
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Valid update | Full payload | 200 | Price card updated |
| Without date (global) | Without date field | 200 | Global price card update |
| Missing sale_channel_id | Without sale_channel_id | 400 | Required field |
| Missing price_card_id | Without price_card_id | 400 | Required field |
| Missing time_slot_id | Without time_slot_id | 400 | Required field |
| Invalid price_card_id | `price_card_id: 99999` | 404 | Price card not found |

---

### TC-SCHED-006: Get Schedule Price Card
**Description:** Get price card for a specific schedule

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler/1/price-card" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Schedule ID | Expected Status | Expected Behavior |
|----------|-------------|-----------------|-------------------|
| Valid schedule | 1 | 200 | Returns price card |
| Non-existent | 99999 | 404 | Not found |
| Invalid ID | "abc" | 400 | Validation error |

---

### TC-SCHED-007: Update Schedule Price Card
**Description:** Update price card for a schedule

**Request:**
```bash
curl -X PUT "http://localhost:3000/api/v1/dashboard/scheduler/1/price-card" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "price_card_id": 2
  }'
```

**Bulk Update Request:**
```bash
curl -X PUT "http://localhost:3000/api/v1/dashboard/scheduler/1/price-card" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "price_card_id": 2,
    "update_all_for_combination": true,
    "business_unit_id": 1,
    "sale_channel_id": 1,
    "product_id": 1,
    "days_of_week": "MON",
    "time_slot_id": 1
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Single update | `{"price_card_id": 2}` | 200 | Single schedule updated |
| Bulk update | With update_all_for_combination | 200 | All matching updated |
| Missing price_card_id | `{}` | 400 | Required field |
| Invalid schedule ID | PUT /scheduler/99999/price-card | 404 | Not found |

---

### TC-SCHED-008: Update Schedule Status
**Description:** Activate or deactivate a schedule

**Request:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/dashboard/scheduler/1/status" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "is_active": false
  }'
```

**Bulk Update Request:**
```bash
curl -X PATCH "http://localhost:3000/api/v1/dashboard/scheduler/1/status" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "is_active": false,
    "update_all_for_combination": true,
    "business_unit_id": 1,
    "sale_channel_id": 1,
    "product_id": 1
  }'
```

**Test Scenarios:**

| Scenario | Test Data | Expected Status | Expected Behavior |
|----------|-----------|-----------------|-------------------|
| Deactivate | `{"is_active": false}` | 200 | Schedule deactivated |
| Activate | `{"is_active": true}` | 200 | Schedule activated |
| Bulk deactivate | With update_all_for_combination | 200 | All matching deactivated |
| Missing is_active | `{}` | 400 | "is_active is required" |
| Invalid is_active | `{"is_active": "no"}` | 400 | Must be boolean |
| Invalid schedule ID | PATCH /scheduler/99999/status | 404 | Not found |

---

### TC-SCHED-009: Get Schedule Date Range
**Description:** Get date range for a schedule batch

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler/1/date-range" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "minDate": "2025-01-01",
    "maxDate": "2025-01-31",
    "count": 22,
    "allDates": ["2025-01-01", "2025-01-02", ...]
  }
}
```

---

### TC-SCHED-010: Get Schedule Dates
**Description:** Get available schedule dates for a business unit

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler/dates?business_unit_id=1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Valid business unit | `business_unit_id=1` | 200 | Returns date array |
| Non-existent | `business_unit_id=99999` | 200 | Empty dates array |
| Missing param | None | 400 | Required field missing |

---

### TC-SCHED-011: Get Schedules Grid
**Description:** Get schedule grid for a specific date

**Request:**
```bash
curl -X GET "http://localhost:3000/api/v1/dashboard/scheduler/grid?business_unit_id=1&date=2025-01-15" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Test Scenarios:**

| Scenario | Query Parameters | Expected Status | Expected Behavior |
|----------|------------------|-----------------|-------------------|
| Valid request | `business_unit_id=1&date=2025-01-15` | 200 | Returns grid data |
| With sale channel | `business_unit_id=1&date=2025-01-15&sale_channel_id=1` | 200 | Filtered grid |
| Missing business_unit_id | `date=2025-01-15` | 400 | Required field |
| Missing date | `business_unit_id=1` | 400 | Required field |
| Invalid date | `date=invalid` | 400 | Invalid date format |

---

## Error Handling Test Cases

### TC-ERR-001: Authentication Errors

| Scenario | Request | Expected Status | Expected Response |
|----------|---------|-----------------|-------------------|
| No token | Any protected endpoint without Authorization header | 401 | "Unauthorized" |
| Invalid token | Authorization: Bearer invalid_token | 401 | "Invalid token" |
| Expired token | Authorization: Bearer expired_token | 401 | "Token expired" |
| Malformed header | Authorization: invalid_format | 401 | "Invalid authorization header" |

### TC-ERR-002: Validation Errors

| Scenario | Request | Expected Status | Expected Response |
|----------|---------|-----------------|-------------------|
| Invalid JSON | Malformed JSON body | 400 | "Invalid JSON" |
| Missing required field | Omit required field | 400 | "field is required" |
| Invalid data type | String instead of number | 400 | "must be a number" |
| Value out of range | Negative ID | 400 | "must be positive" |

### TC-ERR-003: Not Found Errors

| Scenario | Request | Expected Status | Expected Response |
|----------|---------|-----------------|-------------------|
| Non-existent resource | GET /products/99999 | 404 | "Product not found" |
| Invalid route | GET /invalid-route | 404 | "Not found" |

---

## Integration Test Scenarios

### TC-INT-001: Complete Scheduler Flow
1. Create a product
2. Create price cards
3. Create a pricing rule
4. Create a schedule linking them
5. Verify schedule appears in grid
6. Update schedule price card
7. Deactivate schedule
8. Verify schedule is inactive

### TC-INT-002: Product with Access Rules
1. Create a product with DATE_RANGE access rule
2. Verify access rule is applied
3. Update access rule to TIME_RANGE
4. Delete product and verify cascade

### TC-INT-003: Pricing Rule Priority
1. Create multiple pricing rules with different priorities
2. Verify highest priority rule is applied
3. Test blocking vs stackable rules
4. Verify correct price card selection

---

## Performance Test Scenarios

### TC-PERF-001: Bulk Operations
- Create 100 products in parallel
- Create schedules for 30-day range
- Query schedules for large date ranges
- Bulk update schedule status

### TC-PERF-002: Concurrent Access
- Multiple users creating schedules simultaneously
- Concurrent price card updates
- Race condition testing for schedule creation

---

## Notes for Testers

### Environment Variables
```bash
# API Base URL
export BASE_URL="http://localhost:3000/api/v1"

# Test user credentials
export TEST_EMAIL="tester@example.com"
export TEST_PASSWORD="testpassword123"
```

### Common Test Data IDs
- **Business Unit**: 1, 2, 3
- **Sale Channel**: 1, 2, 3
- **Product**: 1, 2, 3
- **Price Card**: 1, 2, 3, 4
- **Time Slot Range**: 1, 2, 3, 4

### Valid Day Codes
- `MON`, `TUE`, `WED`, `THU`, `FRI`, `SAT`, `SUN`

### Date Format
- Always use ISO format: `YYYY-MM-DD` (e.g., `2025-01-15`)

### Response Verification Checklist
- [ ] Status code matches expected
- [ ] `success` field is correct (true/false)
- [ ] `message` field is descriptive
- [ ] `data` field contains expected structure
- [ ] `timestamp` field is present
- [ ] Pagination metadata is present for list endpoints

