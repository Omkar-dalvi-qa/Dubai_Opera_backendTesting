# Seat layout save & schedule-overlay flow (SB editor)

How the **sbseat-layout** editor persists a layout, how a **schedule overlay** differs
from the **master** layout, and exactly where each piece lives so you can edit safely.

> Scope: the `sblayout/:layoutId` endpoints used by `dashboard/app/(dashboard)/sbseat-layout/editor`.
> The POS (`/pos/seat-layout/:scheduleId`) and public (`/external/seat-layout/:schedule_id`)
> read paths are separate services that read the same tables — see `seat-layout-socket-flow.md`.

---

## 1. The three layout "flavours"

All three live in the **same** `screen_layout` row family + child `seats` / `layout_geometry` rows.
There is no separate table per flavour — the difference is `screen_layout.product_id` and the
child rows' `schedule_id`.

| Flavour | `screen_layout.product_id` | child `seats.schedule_id` | Meaning |
|---|---|---|---|
| **Super-master** | `null` | `null` | Reusable template, not tied to any event. |
| **Master** | set (event product) | `null` | Event's own layout, cloned from a super-master when first attached (see `seat-layout-flavours-and-duplication.md`). |
| **Schedule overlay** | set | a real `schedule_id` | Per-show edits (blocking, class/type tweaks) for one occurrence. Overlay rows **win over** master rows on read. |

Key idea: **master rows = `schedule_id IS NULL`**, **overlay rows = `schedule_id = <id>`**.
A seat can have a master row *and* an overlay row with the same `seat_id`; the overlay row is
merged on top when that schedule is requested.

---

## 2. Data model (Prisma — `backend/prisma/schema.prisma`)

- `screen_layout` — the layout revision. Keys: `id`, `screen_id`, `product_id?`, `chart_id` (public),
  `source_layout_id?` (provenance of a clone), `layout_seats`/`screen_meta_data` (legacy JSON blobs,
  **not** used by the SB editor — it uses the normalized tables below).
- `seats` — one row per seat **per scope**. `screen_layout_id`, `schedule_id?`, `seat_id` (stable
  canvas id = `sl_meta_data.id`), `Xposition`/`Yposition`/`rotation`, `ticket_class_id?`, `status`
  (`seat_status` enum), `seat_type`, table/zone/gate/standing fields, `blocked_type_id?`,
  `sale_channel_id?`, `blocked_until?`, `seat_group_id?`. Soft-deleted via `is_deleted`/`is_active`.
- `layout_geometry` — non-seat shapes (circles/tables, rectangles, paths, areas, text, gates,
  standing sections, MRCC groups). `geometry` is **freeform JSON** (so editor-only keys like a table
  circle's `tableSeatIds` round-trip untouched). Also scoped by `schedule_id?`.
- `screen_layout_capacity` — derived seat count per `ticket_class_id`, per scope
  (`@@unique([screen_layout_id, ticket_class_id, schedule_id])`). Rebuilt on every save.

### Seat status codes (numeric API ↔ enum)
`seat-layout.service` (POS) and `sb-layout.service` agree on:
`0 AVAILABLE · 1 HOLD · 2 BOOKED · 3 RESERVED · 4 BLOCKED · 5 HIDDEN`.
In `sb-layout.service` the mapping helpers are `apiStatusToSeatStatus` / `seatStatusToApi`.

---

## 3. The API

Routes mounted in `backend/src/modules/v1/dashboard/seat-layout/seat-layout.route.ts`,
served by `seat-layout.controller.ts` → `SbLayoutService` (`sb-layout.service.ts`).

| Method & path | Controller | Service |
|---|---|---|
| `GET  /dashboard/seat-layout/sblayout/:layoutId?schedule_id=&event_id=` | `getSbLayout` | `getSbLayoutByLayoutId` |
| `POST /dashboard/seat-layout/sblayout/:layoutId?schedule_id=&event_id=` | `saveSbLayout` | `saveSbLayoutByLayoutId` |
| `GET  /dashboard/seat-layout/sblayout/:layoutId/blocked-seats?schedule_id=` | `getScheduleBlockedSeats` | `getScheduleBlockedSeatsByLayoutId` |

Query params (`schedule_id`, `event_id`/`product_id`) are parsed in the controller and passed as
`scheduleIdRaw` / `productIdRaw`. `schedule_id` also accepted in the POST body (`body.schedule_id`).

**Frontend wiring** (`dashboard/lib/api/sb-layout-service.ts`): `getSbLayout` / `saveSbLayout`
build the query from `{ scheduleId, productId }`. The editor calls them from
`EditorLayout.tsx` (`handleSaveLayout` → `saveSbLayout(layoutId, payload, { scheduleId: activeScheduleId, productId: eventProductId })`).
The payload is produced by `editor/layout-api/export-layout.ts` (`exportLayoutToApi`), the inverse
of `import-layout.ts`.

---

## 4. Save decision tree — `saveSbLayoutByLayoutId` (sb-layout.service.ts:1640)

```
resolve scheduleId   (validate it is linked to this layout via event_config; else null)
resolve bookingFlags (booking_done = any linked product has bookings)
resolve eventProductId / linkedProductIds

A. scheduleId == null && booking_done
     -> assertProtectedMasterSeatsPreserved()   // sold/reserved seats must keep seat_id+name+zone_id
                                                 // (move allowed; delete/rename rejected → 400)

B. scheduleId != null && booking_done && overlay rows already exist for this schedule
     -> saveScheduleSeatOverlayOnly()            // metadata-only update of existing overlay rows
     -> return                                   // geometry NOT replaced

C. otherwise (full replace within one transaction, scoped by scheduleId):
     1. soft-delete all seats + geometry for (layoutId, scheduleId)
     2. bulkCreateSeatsInTx(seatsForMaster)      // master save normalizes BLOCKED→AVAILABLE
        bulkCreateGeometryInTx(geometryIn)
     3. if event master save & schedules exist:
            syncBlockedSeatsToScheduleOverlays()  // push blocked seats down to each schedule overlay
     4. syncScreenLayoutCapacities()
return getSbLayoutByLayoutId(...)                 // always re-read the merged view
```

`isEventMasterSave = scheduleId == null && linkedProductIds.length > 0`.

### Master save vs schedule overlay save — the differences

- **Scope of the wipe+recreate**: path C always operates only on rows matching the current
  `schedule_id` (NULL for master, the id for an overlay). A master save never touches overlay rows
  and vice-versa, except via the explicit `syncBlockedSeatsToScheduleOverlays` push.
- **Geometry**: master save replaces geometry. The metadata-only overlay path (B) does **not** touch
  geometry — schedules cannot move seats, only change class/type/status. Path C with a `schedule_id`
  *can* write overlay geometry, but the editor only sends seat-metadata changes for schedules.
- **Blocked seats**: on a master save of an event layout, blocked status is **not** kept on the
  master row — `masterSeatPayloadForEventLayoutSave` strips BLOCKED/HOLD/BOOKED/RESERVED back to
  AVAILABLE, and `syncBlockedSeatsToScheduleOverlays` writes the block onto each schedule overlay
  instead. (Blocking is inherently per-show.) For a **super-master** (no product) blocked stays on
  the master row.
- **Booking protection**: a master save with bookings is allowed but
  `assertProtectedMasterSeatsPreserved` guarantees sold/reserved seats survive with the same
  identity. An overlay save skips any seat whose `availability[seatId].is_booked`.

### Capacity sync — `syncScreenLayoutCapacities` (1504)
Counts seats per `ticket_class_id` from the incoming payload, then upserts `screen_layout_capacity`
for the current scope (rows for classes no longer present are set `capacity=0, is_active=false`).
Master save writes `schedule_id=null` rows; overlay save upserts `schedule_id=<id>` rows.

---

## 5. Read / merge — `getSbLayoutByLayoutId` (sb-layout.service.ts:1312)

```
read master rows (schedule_id null)
isEventLayout? -> stripBlockedFromSeatRow on master (blocked is shown via schedule overlay, not master)

scheduleId == null:
    seats = master (blocked stripped for event layouts)
    schedule_blocked_seats = getMergedBlockedSeatsForLayout()   // union of blocks across schedules
                                                                // (fallback to master blocks)

scheduleId != null:
    read overlay rows for that schedule
    seatByKey = master; then for each overlay row -> mergeScheduleOverlaySeat(master, overlay)
        - overlay BLOCKED  -> overlay wins fully
        - overlay other    -> master geometry/labels + overlay class/type/status
                              (HIDDEN on master is preserved)
    schedule_blocked_seats = getScheduleBlockedSeatsByLayoutId()  // this schedule's blocks only
    geometry = master geometry overlaid by schedule geometry (by geometry_id)

always:
    seat_classes  = all active ticket_class for the screen's org (buildSeatClasses)
    seat_availability = union (master view) or per-schedule booking overlay (buildEventSeatAvailability)
                        when the product has bookings; booked/reserved seats are repainted from it
    flags: booking_done, layout_edit_locked (always false now), event_seat_overlay_enabled (always false)
```

The returned shape is `SbLayoutDataPayload` (`sb-layout.types.ts`). The editor re-imports it via
`importLayoutFromApi`; on the master view of an event with bookings it paints + protects sold/reserved
seats per-seat (see `seat-layout-flavours-and-duplication.md`).

---

## 6. Invariants / gotchas before editing

- **`seat_id` is the join key everywhere** — across master/overlay rows, reservation matching, and
  the canvas. Never regenerate it on save; never let two rows in one scope share it
  (`assertUniqueLayoutSeatIds` enforces uniqueness per scope).
- **Validate before opening the transaction.** `saveSbLayoutByLayoutId` runs
  `assertUniqueLayoutSeatIds` + a dry `apiSeatToCreateData` loop *before* `prisma.$transaction` to
  avoid P2028 (partial work then abort). Large layouts use `SB_LAYOUT_SAVE_TX_OPTIONS`
  (`maxWait 15s`, `timeout 120s`); keep heavy reads out of the transaction.
- **A `schedule_id` is only honored if linked** to the layout via an `event_config`
  (`resolveScheduleId` throws 400 otherwise) — so you can't accidentally write an overlay for an
  unrelated schedule.
- **Geometry JSON is a safe place for editor-only data** (it round-trips untouched). Example: a table
  circle stores `tableSeatIds` so seat↔table membership survives without an API/DB column.
- **Adding a new persisted seat field** requires touching: Prisma `seats` model → `apiSeatToCreateData`
  + `seatRowToApi` + `seatSelect` (read) in `sb-layout.service.ts` → `SbLayoutSeatPayload`
  (`sb-layout.types.ts`) → `exportSeatToApi` / `importSeatFromApi` (editor) → POS/website read
  services if it should appear there too.
- **The POS/public read services are separate** (`modules/v1/pos/seat-layout`,
  `modules/v1/external-new/seat-layout`) and have their own status/merge logic — update them in
  parallel for anything that must show at booking time.
