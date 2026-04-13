# Seat layout Socket.IO flow

This document describes how real-time **seat locking** works between **galaxy-dashboard** (embedded seat layout), **nuvio-backend** (Socket.IO + lock store), and what you need to do on a **custom web app** to listen to the same events.

---

## What the socket is for

Socket.IO is used for **ephemeral locks** while users pick seats (not for replacing the REST seat layout API):

- **`soft`** — short-lived lock while someone is selecting (15s TTL, extended by heartbeat).
- **`cart`** — longer lock when a seat is held in a cart (10 minutes TTL).

Everyone in the same **event** sees lock state via **`seats:state`** (snapshot on join) and **`seats:update`** (deltas). **`seatId`** is the stable layout seat id from `sl_meta_data.id` (same id the seat layout viewer uses).

---

## When the dashboard opens a socket connection

The public seat layout page (`galaxy-dashboard/public/seat-layout/[screenId]/page.js`) only wires Socket.IO when **`seatSocketPolicyOn`** is true **and** `socketServerUrl` and `eventId` are set.

| Condition | Socket |
|-----------|--------|
| Query `seatSocket=0` | Off (HTTP-only) |
| Query `seatSocket=1` | On (forced) |
| No `businessUnitId` or no `apiBaseUrl` in the iframe URL | Off |
| `businessUnitId` + `apiBaseUrl` | Fetches `GET .../external/business-units/:id/seat-layout-socket-policy?sale_channel_id=` → **`seat_layout_socket_enabled`** turns socket on or off |

**Dashboard embed** (`components/pos-ui/tickets/seat-layout.tsx`) builds the iframe query: `chartId`, `eventId`, `apiBaseUrl`, optional `businessUnitId`, `saleChannelId`, `seatSocket`. If the business unit id is omitted from the URL (and not added via your own embed), the page stays **HTTP-only** for sockets.

**Socket server URL** is derived from `apiBaseUrl` by stripping the REST suffix:

- `https://api.example.com/endpoint/v1` → `https://api.example.com`

That origin is where Socket.IO is mounted (path `/socket.io`).

---

## Frontend (galaxy-dashboard)

### Files

| Piece | Location |
|-------|----------|
| Iframe URL / params | `components/pos-ui/tickets/seat-layout.tsx` |
| Policy fetch + `useSeatSocket` gate | `public/seat-layout/[screenId]/page.js` |
| React hook | `public/seat-layout/socket/useSeatSocket.ts` |
| Socket.IO singleton client | `public/seat-layout/socket/seatSocketClient.js` |

### Client behavior (summary)

1. **`seatSocketClient.connect(serverUrl, eventConfigId, userId?)`**
   - Opens `io(serverUrl, { path: '/socket.io', transports: ['websocket','polling'], withCredentials: true, auth: { userId } })`.
2. On **`connect`**, emits **`join:event`** with `{ eventConfigId, userId }`.
3. Subscribes to **`seats:state`** and **`seats:update`**; merges `data.updates` into a `Map` of seat lock info.
4. Every **10s**, if this tab holds locks, emits **`seat:heartbeat`** with `{ eventConfigId, seatIds }`.
5. **`lockSeat` / `unlockSeat`** emit **`seat:lock`** / **`seat:unlock`** with ack on lock.

### Server → client payload shape (what your UI should expect)

Batch shape (both events):

```ts
{
  eventConfigId: number;
  updates: Array<{
    seatId: string;
    status: 'available' | 'soft-locked' | 'cart-locked';
    expiresAt?: number;
  }>;
  timestamp: number;
}
```

- **`seats:state`**: sent to **this socket only** right after **`join:event`**, and only if there are existing locks (otherwise you may get no snapshot).
- **`seats:update`**: broadcast to the room **`event:{eventConfigId}`** after lock/unlock/disconnect (batched ~50ms).

---

## Backend (nuvio-backend)

### Files

| Piece | Location |
|-------|----------|
| HTTP + Socket attach | `src/server.ts` → `initSocketGateway(httpServer)` |
| Socket.IO config (CORS, path) | `src/socket/socket.gateway.ts` |
| Rooms, locks, broadcasts | `src/socket/socket.service.ts` |
| Payload types | `src/socket/types.ts` |
| Lock storage (Redis or in-process) | `src/socket/seat-lock.store.ts` |
| Public REST: enable socket for BU/channel | `GET /external/business-units/:business_unit_id/seat-layout-socket-policy` |
| Policy logic | `src/modules/dashboard/business-unit/business-unit-setting.service.ts` (`SEAT_LAYOUT_SOCKET` metadata) |

### CORS / credentials

`socket.gateway.ts` uses **`FRONTEND_URL`** (comma-separated origins). If empty, **`origin: *`** with **`credentials: true`** is used. For browser apps with cookies, you typically want your site origin listed in **`FRONTEND_URL`**.

### Client → server events

| Event | Payload | Notes |
|-------|---------|--------|
| `join:event` | `{ eventConfigId, userId? }` | Joins room `event:{eventConfigId}`; may emit `seats:state` |
| `seat:lock` | `{ eventConfigId, seatId, lockType?: 'soft' \| 'cart' }` | Ack: `{ success, error? }` |
| `seat:unlock` | `{ eventConfigId, seatId }` | Fire-and-forget |
| `seat:heartbeat` | `{ eventConfigId, seatIds: string[] }` | Extends soft locks for this socket |

### Server → client events

| Event | When |
|-------|------|
| `seats:state` | After `join:event`, snapshot of current locks for that event |
| `seats:update` | After lock acquired/released, peer disconnect, etc. |

### Lock store

- If **`REDIS_URL`** is set and Redis is reachable, locks are shared across Node instances.
- Otherwise an **in-process** store is used (fine for single-instance dev).

---

## What to do on the web (custom site) to listen to socket events

### 1. Preconditions

- Know **`eventConfigId`** (same as `eventId` in the embed URL — the event config id used for the layout).
- Know the **API origin** (same host as your REST API, **without** `/endpoint/v1` for the Socket.IO client URL).
- Ensure your **origin** is allowed (configure **`FRONTEND_URL`** on the backend if you use strict CORS / credentials).

### 2. Optional: match dashboard policy

If you want the same on/off rule as the embedded page, call (no API key, same as seat layout public flow):

`GET {apiBaseUrl}/external/business-units/{businessUnitId}/seat-layout-socket-policy?sale_channel_id={optionalSaleChannelId}`

Use `data.seat_layout_socket_enabled` from the JSON body. Only connect when `true` (or force on for your own product decision).

### 3. Connect with `socket.io-client`

Use the **same** path and transport defaults as `seatSocketClient.js`:

```javascript
import { io } from "socket.io-client";

const serverUrl = "https://api.example.com"; // strip /endpoint/v1 from api base
const eventConfigId = 12345;

const socket = io(serverUrl, {
  path: "/socket.io",
  transports: ["websocket", "polling"],
  withCredentials: true, // if you rely on cookies
  auth: { userId: "optional-stable-id" }, // optional; server reads handshake.auth.userId
});

socket.on("connect", () => {
  socket.emit("join:event", { eventConfigId, userId: "optional-stable-id" });
});

socket.on("seats:state", (data) => {
  console.log("snapshot", data.updates);
});

socket.on("seats:update", (data) => {
  console.log("delta", data.updates);
});

socket.on("disconnect", (reason) => {
  console.log("disconnected", reason);
});
```

### 4. If you also need to lock seats from your app

Mirror the client:

- **`seat:lock`** with callback ack (timeout recommended, e.g. 4s).
- **`seat:unlock`** when releasing.
- **`seat:heartbeat`** every ~10s for seats in **`soft`** lock that you still hold.

Use the same **`seatId`** strings as the layout (layout seat ids).

### 5. If you only embed the iframe

The iframe runs the socket **inside** the embed origin (your dashboard domain), not on your parent page. To react on the parent site, use the existing **`postMessage`** bridge (`source: 'galaxy-seat-layout-webview'`, `type: 'selectionChange'`) for selections — that is separate from raw Socket.IO. For **lock presence** on the parent, either:

- connect your parent page as above (same event room), or  
- extend the embed to postMessage lock updates (not implemented in the snippet above; would be a feature addition).

---

## Quick reference: event names

| Direction | Event |
|-----------|--------|
| C → S | `join:event`, `seat:lock`, `seat:unlock`, `seat:heartbeat` |
| S → C | `seats:state`, `seats:update` |

---

## Debugging

- Browser console filters: **`[seat-layout]`**, **`[SeatLayoutStep]`** (embed params and policy resolution).
- Backend: socket connection logs under **`[socket]`** / **`[seat-lock]`** in the Node logger.
