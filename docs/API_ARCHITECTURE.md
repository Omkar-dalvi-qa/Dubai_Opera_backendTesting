# API Architecture Documentation

## Table of Contents

1. [Overview](#overview)
2. [Request Standards](#request-standards)
3. [Response Standards](#response-standards)
4. [Error Handling](#error-handling)
5. [Validation](#validation)
6. [Middleware Stack](#middleware-stack)
7. [Route Structure](#route-structure)
8. [Best Practices](#best-practices)
9. [Examples](#examples)

---

## Overview

This API follows a standardized RESTful architecture with consistent request and response formats. The architecture is built on Express.js with TypeScript, ensuring type safety and maintainability.

### Key Principles

- **Consistency**: All endpoints follow the same request/response patterns
- **Type Safety**: Full TypeScript support with proper typing
- **Validation**: Request validation using Joi schemas
- **Error Handling**: Centralized error handling with proper status codes
- **Security**: Built-in security middleware (CORS, rate limiting, sanitization)
- **Logging**: Comprehensive request/response logging

---

## Request Standards

### HTTP Methods

The API follows RESTful conventions:

| Method   | Usage                  | Example                    |
| -------- | ---------------------- | -------------------------- |
| `GET`    | Retrieve resources     | `GET /api/v1/users`        |
| `POST`   | Create new resources   | `POST /api/v1/users`       |
| `PUT`    | Update entire resource | `PUT /api/v1/users/:id`    |
| `DELETE` | Delete resources       | `DELETE /api/v1/users/:id` |

### Request Headers

All requests should include:

```
Content-Type: application/json
Accept: application/json
```

For authenticated endpoints:

```
Authorization: Bearer <token>
```

### Request Body Structure

Request bodies should be valid JSON objects:

```json
{
  "field1": "value1",
  "field2": "value2"
}
```

### Query Parameters

Query parameters are used for:

- **Pagination**: `page`, `limit`
- **Filtering**: `search`, `filter`
- **Sorting**: `sortBy`, `sortOrder`
- **Flags**: `is_all`, `include_deleted`

**Example:**

```
GET /api/v1/users?page=1&limit=10&search=john&sortBy=created_at&sortOrder=desc
```

### Route Parameters

Route parameters are used for resource identification:

```
GET /api/v1/users/:id
PUT /api/v1/users/:id
DELETE /api/v1/users/:id
```

**Validation:**

- UUIDs are validated using Joi schemas
- Parameters are sanitized and validated before reaching controllers

### Request Size Limits

- **Body**: Maximum 10MB (`express.json({ limit: '10mb' })`)
- **URL**: Standard URL length limits apply

---

## Response Standards

### Standard Response Format

All API responses follow a consistent structure:

```typescript
interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    pages?: number;
    [key: string]: unknown;
  };
  timestamp: string;
}
```

### Success Response (200 OK)

```json
{
  "success": true,
  "message": "Users fetched successfully",
  "data": {
    "id": "uuid",
    "username": "john_doe",
    "email": "john@example.com"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Created Response (201 Created)

```json
{
  "success": true,
  "message": "User created successfully",
  "data": {
    "id": "uuid",
    "username": "john_doe",
    "email": "john@example.com"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Paginated Response (200 OK)

```json
{
  "success": true,
  "message": "Users fetched successfully",
  "data": [
    {
      "id": "uuid-1",
      "username": "user1"
    },
    {
      "id": "uuid-2",
      "username": "user2"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "pages": 10
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### No Content Response (204 No Content)

```json
{
  "success": true,
  "message": "No content",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Error Response Format

```json
{
  "success": false,
  "message": "Error message describing what went wrong",
  "data": {},
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### HTTP Status Codes

| Status Code | Usage                 | Response Helper   |
| ----------- | --------------------- | ----------------- |
| `200`       | Success               | `res.success()`   |
| `201`       | Created               | `res.created()`   |
| `204`       | No Content            | `res.noContent()` |
| `400`       | Bad Request           | `res.fail()`      |
| `401`       | Unauthorized          | `res.fail()`      |
| `403`       | Forbidden             | `res.fail()`      |
| `404`       | Not Found             | `res.fail()`      |
| `422`       | Validation Error      | `res.fail()`      |
| `500`       | Internal Server Error | `res.fail()`      |
| `503`       | Service Unavailable   | `res.fail()`      |

### Response Helpers

The API provides middleware-extended response helpers:

```typescript
// Success response
res.success(data, message?, statusCode?);

// Created response (201)
res.created(data, message?);

// Paginated response
res.paginated(data[], page, limit, total, message?);

// Error response
res.fail(message, statusCode?, data?);

// No content response (204)
res.noContent(message?);
```

**Alternative Utility Functions:**

You can also use utility functions from `@/utils/response`:

```typescript
import { successResponse, errorResponse, paginatedResponse, createdResponse } from '@/utils/response';

successResponse(res, data, message, statusCode);
errorResponse(res, message, statusCode, data);
paginatedResponse(res, data[], page, limit, total, message);
createdResponse(res, data, message);
```

---

## Error Handling

### Error Response Structure

All errors follow a consistent format:

```json
{
  "success": false,
  "message": "Error message",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Custom Error Class

The API uses a custom `AppError` class:

```typescript
class AppError extends Error {
  statusCode: number;
  isOperational: boolean;
  timestamp: string;
}
```

### Error Types

1. **Validation Errors (400)**
   - Invalid request body/query/params
   - Format: `"Validation failed: field1: error message, field2: error message"`

2. **Not Found Errors (404)**
   - Resource not found
   - Route not found

3. **Server Errors (500)**
   - Internal server errors
   - In production: Generic message
   - In development: Full error details with stack trace

4. **Service Unavailable (503)**
   - External service failures
   - Database connection issues

### Error Logging

All errors are logged with:

- Error message and stack trace
- Request details (method, URL, IP, user agent)
- Timestamp
- Status code

---

## Validation

### Validation Framework

The API uses **Joi** for request validation with the following features:

- Type conversion
- Unknown field stripping
- Custom error messages
- Validation of body, query, and params

### Validation Middleware

```typescript
import { validateRequest } from '@/middleware/validateRequest';

// Validate body, query, and params
validateRequest({
  body: schema,
  query: schema,
  params: schema,
});

// Validate only body
validateBody(schema);

// Validate only query
validateQuery(schema);

// Validate only params
validateParams(schema);
```

### Validation Schema Example

```typescript
import Joi from 'joi';

export const createUserBodySchema = Joi.object({
  username: Joi.string().min(3).max(50).required().messages({
    'string.base': 'username must be a string',
    'string.min': 'username must be at least 3 characters long',
    'any.required': 'username is required',
  }),
  email: Joi.string().email().optional(),
  password: Joi.string().min(8).max(128).required(),
});
```

### Validation Error Response

```json
{
  "success": false,
  "message": "Validation failed: username: must be at least 3 characters long, email: must be a valid email address",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Common Validation Patterns

- **UUID**: `Joi.string().uuid()`
- **Email**: `Joi.string().email()`
- **Pagination**: `page: Joi.number().integer().min(1).default(1)`
- **Sorting**: `sortBy: Joi.string().valid('created_at', 'updated_at')`
- **Optional fields**: `.optional()`
- **Required fields**: `.required()`
- **Default values**: `.default(value)`

---

## Middleware Stack

The middleware is applied in the following order:

1. **Security Middleware**
   - Security headers (helmet)
   - CORS configuration
   - Rate limiting

2. **Compression**
   - Response compression (gzip)

3. **Response Time Header**
   - Adds `X-Response-Time` header

4. **Body Parsing**
   - JSON parsing (10MB limit)
   - URL-encoded parsing

5. **Input Sanitization**
   - XSS protection
   - SQL injection prevention

6. **Request Logging**
   - Logs incoming requests
   - Logs completed requests with duration

7. **Response Middleware**
   - Extends response object with helper methods

8. **Routes**
   - Health check routes
   - API routes (`/api/v1/*`)

9. **Error Handlers**
   - 404 Not Found handler
   - Global error handler

### Middleware Order Importance

⚠️ **Critical**: The order of middleware matters. Security middleware must come first, and error handlers must come last.

---

## Route Structure

### Route Organization

Routes are organized by feature/module:

```
/api/v1/
  ├── users/
  ├── roles/
  ├── organizations/
  ├── business-units/
  ├── locations/
  ├── aggregators/
  ├── categories/
  └── ...
```

### Route File Structure

Each module follows this structure:

```
module-name/
  ├── module-name.controller.ts    # Request handlers
  ├── module-name.service.ts        # Business logic
  ├── module-name.route.ts          # Route definitions
  ├── module-name.validator.ts      # Joi validation schemas
  └── module-name.types.ts          # TypeScript types
```

### Route Definition Example

```typescript
import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { UsersController } from './users.controller';
import { createUserBodySchema, userIdParamsSchema } from './users.validator';

const router = Router();
const usersController = new UsersController();

router.post('/', validateRequest({ body: createUserBodySchema }), usersController.createUser);

router.get('/:id', validateRequest({ params: userIdParamsSchema }), usersController.getUserById);

export default router;
```

### Controller Example

```typescript
import { Request, Response, NextFunction } from 'express';
import { UsersService } from './users.service';

export class UsersController {
  async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userData = req.body;
      const user = await usersService.createUser(userData);
      res.created(user, 'User created successfully');
    } catch (error) {
      res.fail((error as Error).message, 500);
    }
  }
}
```

---

## Best Practices

### 1. Always Use Validation

✅ **Good:**

```typescript
router.post('/', validateRequest({ body: createUserBodySchema }), usersController.createUser);
```

❌ **Bad:**

```typescript
router.post('/', usersController.createUser); // No validation
```

### 2. Use Standard Response Helpers

✅ **Good:**

```typescript
res.success(data, 'Operation successful');
res.created(data, 'Resource created');
res.paginated(data, page, limit, total, 'Data fetched');
res.fail('Error message', 400);
```

❌ **Bad:**

```typescript
res.status(200).json({ data }); // Inconsistent format
```

### 3. Handle Errors Properly

✅ **Good:**

```typescript
try {
  const result = await service.doSomething();
  res.success(result);
} catch (error) {
  if (error instanceof AppError) {
    res.fail(error.message, error.statusCode);
  } else {
    res.fail('Internal server error', 500);
  }
}
```

### 4. Use TypeScript Types

✅ **Good:**

```typescript
interface CreateUserRequest {
  username: string;
  email: string;
}

const userData: CreateUserRequest = req.body;
```

### 5. Follow RESTful Conventions

✅ **Good:**

- `GET /api/v1/users` - List users
- `GET /api/v1/users/:id` - Get user
- `POST /api/v1/users` - Create user
- `PUT /api/v1/users/:id` - Update user
- `DELETE /api/v1/users/:id` - Delete user

### 6. Use Async/Await with Error Handling

✅ **Good:**

```typescript
async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await service.getUserById(req.params.id);
    res.success(user);
  } catch (error) {
    res.fail((error as Error).message, 500);
  }
}
```

### 7. Provide Meaningful Error Messages

✅ **Good:**

```typescript
res.fail('User not found', 404);
res.fail('Invalid email format', 400);
```

❌ **Bad:**

```typescript
res.fail('Error', 400); // Too generic
```

### 8. Use Pagination for List Endpoints

✅ **Good:**

```typescript
const { page = 1, limit = 10 } = req.query;
const { data, total } = await service.getAll({ page, limit });
res.paginated(data, page, limit, total);
```

---

## Examples

### Complete Endpoint Example

**Route** (`users.route.ts`):

```typescript
import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { UsersController } from './users.controller';
import { createUserBodySchema, getAllUsersQuerySchema } from './users.validator';

const router = Router();
const usersController = new UsersController();

router.get('/', validateRequest({ query: getAllUsersQuerySchema }), usersController.getAllUsers);

router.post('/', validateRequest({ body: createUserBodySchema }), usersController.createUser);

export default router;
```

**Controller** (`users.controller.ts`):

```typescript
import { Request, Response, NextFunction } from 'express';
import { UsersService } from './users.service';

export class UsersController {
  async getAllUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;

      const { users, total } = await usersService.getAllUsers({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
      });

      res.paginated(users, Number(page), Number(limit), total, 'Users fetched successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error', 500);
    }
  }

  async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userData = req.body;
      const user = await usersService.createUser(userData);
      res.created(user, 'User created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error', 500);
    }
  }
}
```

**Validator** (`users.validator.ts`):

```typescript
import Joi from 'joi';

export const getAllUsersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
});

export const createUserBodySchema = Joi.object({
  username: Joi.string().min(3).max(50).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
});
```

### Request/Response Flow

1. **Client Request**

   ```
   POST /api/v1/users
   Content-Type: application/json

   {
     "username": "john_doe",
     "email": "john@example.com",
     "password": "securepassword"
   }
   ```

2. **Middleware Processing**
   - Security middleware
   - Body parsing
   - Input sanitization
   - Request logging

3. **Validation**
   - Joi schema validation
   - Type conversion
   - Error if validation fails

4. **Controller**
   - Business logic execution
   - Service layer interaction

5. **Response**
   ```json
   {
     "success": true,
     "message": "User created successfully",
     "data": {
       "id": "uuid",
       "username": "john_doe",
       "email": "john@example.com"
     },
     "timestamp": "2024-01-15T10:30:00.000Z"
   }
   ```

---

## Summary

This API architecture ensures:

- ✅ Consistent request/response formats
- ✅ Type-safe development with TypeScript
- ✅ Comprehensive validation
- ✅ Centralized error handling
- ✅ Security best practices
- ✅ Maintainable code structure
- ✅ Clear documentation

All endpoints should follow these standards to maintain consistency and reliability across the API.
