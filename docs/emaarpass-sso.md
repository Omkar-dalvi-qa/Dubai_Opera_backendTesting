# EmaarPASS SSO (Authorization Code Flow)

This document describes how the frontend should use the backend to complete login via **EmaarPASS** (OAuth 2.0 Authorization Code Flow / OIDC).

Per the integration doc, **the frontend must never call EmaarPASS APIs directly**. The backend keeps `client_secret` server-side and proxies all calls to EmaarPASS.

## Configuration (backend only)

Set these environment variables on the backend:

- `EMAAR_PASS_DOMAIN` (example: `https://dev-accounts-emaar-com.azurewebsites.net`)
- `EMAAR_PASS_CLIENT_ID`
- `EMAAR_PASS_CLIENT_SECRET`

Notes:

- `redirect_uri` must be **whitelisted** in EmaarPASS.
- The authorization `code` is **short-lived** (doc mentions ~10 seconds). Exchange it immediately.

## Backend endpoints

All routes are under:

- Base path: `/endpoint/v1/emaar-paas-auth`

## Curl examples

### Variables

```bash
# Adjust host/port as needed
BASE_URL="http://localhost:3000/endpoint/v1"

# Must be whitelisted in EmaarPASS
REDIRECT_URI="https://dev-test/redirect"

# Optional but recommended (CSRF / return path)
STATE="some-csrf-or-return-state"
```

### 1) Generate EmaarPASS Sign-In URL (redirect the user)

```bash
curl -G "${BASE_URL}/emaar-paas-auth/sign-in-url" \
  --data-urlencode "redirect_uri=${REDIRECT_URI}" \
  --data-urlencode "state=${STATE}" \
  --data-urlencode "lang=en"
```

Response includes:

- `data.url`: the EmaarPASS login page URL

### 2) Generate EmaarPASS Sign-Up URL (redirect the user)

```bash
curl -G "${BASE_URL}/emaar-paas-auth/sign-up-url" \
  --data-urlencode "redirect_uri=${REDIRECT_URI}" \
  --data-urlencode "state=${STATE}" \
  --data-urlencode "lang=en"
```

### 3) Exchange authorization code for EmaarPASS tokens (server-side)

Use this if you only want **EmaarPASS** tokens returned (no local app session).

```bash
CODE="paste-code-from-callback"

curl -X POST "${BASE_URL}/emaar-paas-auth/token" \
  -H "Content-Type: application/json" \
  -d "{ \"code\": \"${CODE}\", \"redirect_uri\": \"${REDIRECT_URI}\", \"state\": \"${STATE}\" }"
```

### 4) Exchange code and create an app login session (recommended)

This endpoint:

- Exchanges the code with EmaarPASS
- Resolves the local user by **email** (from `id_token` or `/api/v1/user/me`)
- Issues the **app JWT** (same shape as `/auth/login`)
- Also returns `emaar.*` tokens for refresh/profile proxy calls

```bash
CODE="paste-code-from-callback"

curl -X POST "${BASE_URL}/emaar-paas-auth/login" \
  -H "Content-Type: application/json" \
  -d "{ \"code\": \"${CODE}\", \"redirect_uri\": \"${REDIRECT_URI}\", \"state\": \"${STATE}\" }"
```

#### POS user variant (requires `terminal_code`)

If the local user is a POS user, include `terminal_code` (same requirement as password login):

```bash
TERMINAL_CODE="T123"

curl -X POST "${BASE_URL}/emaar-paas-auth/login" \
  -H "Content-Type: application/json" \
  -d \"{ \\\"code\\\": \\\"${CODE}\\\", \\\"redirect_uri\\\": \\\"${REDIRECT_URI}\\\", \\\"state\\\": \\\"${STATE}\\\", \\\"terminal_code\\\": \\\"${TERMINAL_CODE}\\\" }\"
```

### 5) Refresh EmaarPASS access token (server-side)

```bash
REFRESH_TOKEN="paste-refresh-token"

curl -X POST "${BASE_URL}/emaar-paas-auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{ \"refresh_token\": \"${REFRESH_TOKEN}\" }"
```

### 6) Retrieve EmaarPASS profile via backend proxy

```bash
ACCESS_TOKEN="paste-access-token"

curl -X POST "${BASE_URL}/emaar-paas-auth/profile" \
  -H "Content-Type: application/json" \
  -d "{ \"access_token\": \"${ACCESS_TOKEN}\" }"
```

## Suggested frontend flow

1. Call `GET /sign-in-url` (or `/sign-up-url`) and redirect the browser to `data.url`.
2. On callback, extract `code` (and `state`), verify `state` on the frontend.
3. Call `POST /login` with `{ code, redirect_uri, state }` to obtain the **app token**.
4. Use the app token for all app APIs. Use `/refresh` and `/profile` only through backend.

