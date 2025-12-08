# Authentication API Reference

## Base URL
```
/api/v1/auth
```

---

## Endpoints

### 1. Login

**POST** `/api/v1/auth/login`

Authenticates a user and returns a JWT token along with user information.

#### Route/Path
```
POST /api/v1/auth/login
```

#### Method
```
POST
```

#### Payload
```json
{
  "username": "string",
  "password": "string"
}
```

| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `username` | string | Yes | User's username | Minimum 3 characters, maximum 255 characters |
| `password` | string | Yes | User's password | Minimum 8 characters, maximum 128 characters |

#### Response

##### Success (200 OK)
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "username": "johndoe",
      "email": "john@example.com",
      "mobile": "+1234567890",
      "first_name": "John",
      "last_name": "Doe",
      "role": {
        "id": "role-uuid",
        "name": "Admin"
      },
      "organization": {
        "id": "org-uuid",
        "name": "Example Organization",
        "logo_url": "https://example.com/logo.png"
      }
    },
    "mode": "development"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request)
```json
{
  "success": false,
  "message": "Invalid username or password",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Validation Error)
```json
{
  "success": false,
  "message": "Validation failed: username: username is required, password: password must be at least 8 characters long",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Inactive Account)
```json
{
  "success": false,
  "message": "Account is inactive. Please contact administrator",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

---

### 2. Forgot Password

**POST** `/api/v1/auth/forgot-password`

Sends a password reset email to the user if an account exists with the provided email or username.

#### Route/Path
```
POST /api/v1/auth/forgot-password
```

#### Method
```
POST
```

#### Payload
```json
{
  "email_or_username": "string"
}
```

| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `email_or_username` | string | Yes | User's email address or username | Minimum 3 characters, maximum 255 characters |

#### Response

##### Success (200 OK)
```json
{
  "success": true,
  "message": "If an account exists with that email or username, a password reset link has been sent.",
  "data": {
    "message": "If an account exists with that email or username, a password reset link has been sent."
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

**Note:** The response message is intentionally generic for security purposes. It does not reveal whether the account exists or not.

##### Error (400 Bad Request - Validation Error)
```json
{
  "success": false,
  "message": "Validation failed: email_or_username: email_or_username is required",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - No Email Associated)
```json
{
  "success": false,
  "message": "No email address associated with this account. Please contact administrator",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Inactive Account)
```json
{
  "success": false,
  "message": "Account is inactive. Please contact administrator",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (500 Internal Server Error)
```json
{
  "success": false,
  "message": "Failed to send password reset email. Please try again later.",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### Email Content

When a password reset is requested, an email is sent to the user's email address containing:
- A reset link with a unique token
- Instructions to reset the password
- Token expiration information (1 hour)
- Security notice if the user didn't request the reset

The reset link format: `{FRONTEND_URL}/reset-password?token={reset_token}`

---

### 3. Reset Password

**POST** `/api/v1/auth/reset-password`

Resets the user's password using a valid reset token.

#### Route/Path
```
POST /api/v1/auth/reset-password
```

#### Method
```
POST
```

#### Payload
```json
{
  "token": "string",
  "password": "string"
}
```

| Field | Type | Required | Description | Constraints |
|-------|------|----------|-------------|-------------|
| `token` | string (UUID) | Yes | Password reset token received via email | Must be a valid UUID |
| `password` | string | Yes | New password | Minimum 8 characters, maximum 128 characters |

#### Response

##### Success (200 OK)
```json
{
  "success": true,
  "message": "Password has been reset successfully. You can now login with your new password.",
  "data": {
    "message": "Password has been reset successfully. You can now login with your new password."
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Invalid Token)
```json
{
  "success": false,
  "message": "Invalid or expired reset token",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Token Already Used)
```json
{
  "success": false,
  "message": "This reset token has already been used",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Token Expired)
```json
{
  "success": false,
  "message": "Reset token has expired. Please request a new password reset",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Validation Error)
```json
{
  "success": false,
  "message": "Validation failed: token: token must be a valid UUID, password: password must be at least 8 characters long",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (400 Bad Request - Inactive Account)
```json
{
  "success": false,
  "message": "Account is inactive. Please contact administrator",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

##### Error (500 Internal Server Error)
```json
{
  "success": false,
  "message": "Internal server error",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### Token Expiration

- Reset tokens expire **1 hour** after creation
- Each token can only be used **once**
- After successful password reset, the token is marked as used and cannot be reused

---

## Security Notes

1. **Password Requirements**: Passwords must be at least 8 characters long and maximum 128 characters.

2. **Token Security**:
   - Reset tokens are UUIDs generated securely
   - Tokens expire after 1 hour
   - Tokens are single-use only
   - Previous unused tokens are invalidated when a new reset is requested

3. **Email Privacy**: The forgot-password endpoint does not reveal whether an account exists or not to prevent user enumeration attacks.

4. **Account Status**: Inactive or deleted accounts cannot reset their passwords.

5. **Rate Limiting**: Consider implementing rate limiting on these endpoints to prevent abuse.

---

## Example Usage

### Login Flow
```bash
# 1. Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "johndoe",
    "password": "securepassword123"
  }'
```

### Password Reset Flow
```bash
# 1. Request password reset
curl -X POST http://localhost:3000/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{
    "email_or_username": "john@example.com"
  }'

# 2. User receives email with reset link
# 3. User clicks link and is redirected to frontend reset page
# 4. Frontend calls reset-password API with token and new password

curl -X POST http://localhost:3000/api/v1/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{
    "token": "123e4567-e89b-12d3-a456-426614174000",
    "password": "newsecurepassword123"
  }'
```

---

## Environment Variables Required

The following environment variables must be configured for password reset functionality:

```env
# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM_EMAIL=noreply@example.com
SMTP_FROM_NAME=Nuvio Events

# Frontend URL (for password reset links)
FRONTEND_URL=http://localhost:3000
```

