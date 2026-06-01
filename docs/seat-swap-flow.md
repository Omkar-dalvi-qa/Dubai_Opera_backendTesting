# POS seat swap (paid bookings)

This document describes **swapping seats after checkout** for **paid** POS transactions that include **event** seats. It covers the backend API, data model, dashboard flow, and operational notes.

The same guide also lives in `galaxy-dashboard/docs/seat-swap-flow.md` (kept in sync manually).

---

## Purpose

After a customer has paid, staff can move them to different seats **without creating a new reservation**, subject to availability and **same-or-higher** ticket pricing per swapped line. Totals on the **reservation** and **transaction** are recalculated; any **grand total increase** must be handled separately in POS (no automatic payment capture in this flow).

---

## Preconditions

1. **Transaction** is **`PAID`** and linked to a **reservation** with **EVENT** `reservation_item` rows in **`SOLD`** status with a non-empty **`seat_slot_key`** (one physical seat per line).
2. **Event layout** is configured so **`getBookingDetails`** can return **`swap_layout`**:
   - `event_config` row for the schedule’s **`schedule_id`**
   - linked **`screen_layout.chart_id`** (used as the seat iframe **chart id**)
3. Database schema includes swap-related fields (see **Data model**). Run migrations and **`npx prisma generate`**.

---

## Business rules

| Rule | Behavior |
|------|----------|
| How many swaps | You cannot swap **more lines** than there are **sold event seat lines** on the reservation. |
| Downgrade | **Not allowed**: new seat’s resolved **unit price** (from the schedule price card via **`getPrice`**) must be **≥** the line’s current **`unit_price`**. |
| Availability | Target seat must not be **SOLD**, **RESERVED**, or an active **HOLD** on **another** reservation for the same schedule (same row/seat/chart/zone/layout id rules as booking). |
| Same booking | Target seat must not already be held on **this** reservation (excluding the line being replaced). |
| Batch | Within one request, two swaps cannot target the **same** new **`seat_slot_key`**. |

---

## Backend API

**Swap (authenticated POS user)**  

`POST /endpoint/v1/pos/booking/transaction/:transaction_id/swap-seats`  
(Exact prefix depends on your API mount; same auth as other POS booking routes — **`verifyUserToken`**.)

**Body:**

```json
{
  "swaps": [
    {
      "from_reservation_item_id": 12345,
      "selected_seat": { }
    }
  ]
}
```

- **`from_reservation_item_id`**: `reservation_item.id` for a **sold** event seat line on this transaction’s reservation.
- **`selected_seat`**: Same shape the seat layout sends via **`postMessage`** / booking flow. The service maps it with **`mapSelectedSeatToReservationFields`** and **`buildEventSeatSlotKey`**.

**No seat layout (class-only):** send `{ "swap_class_only": true, "category": <ticket_class_id> }`. Physical seat / slot is unchanged; class and price update (upgrade / same price only). **`getBookingDetails`** returns **`swap_ticket_classes`** when there is no **`layout_chart_id`**, for the UI class picker.

**Success response (conceptual):**

- **`delta_grand_total`**: Change in **grand total** for the transaction (positive if customer owes more).
- **`reservation` / `transaction`**: Updated **`sub_total`**, **`tax_amount`**, **`grand_total`** (transaction **`discount_amount`** is kept when recomputing **`grand_total`**).
- **`new_reservation_item_ids`**: Created lines.
- **`transaction.is_swapped`**: Set to **`true`**.

**Errors:** `400` validation, `409` seat no longer available, etc. (**`AppError`**). Swap **preview** and **apply** recompute unit prices only on the server (`resolveEventSwapUnitPrice`: price card, then `getPriceForEvent` with sale channel from transaction meta or inferred from the reservation, then schedule card, then `event_pricing` catalog). The UI must not send prices — only ticket class / seat identity.

**Implementation:** `src/modules/pos/booking/booking.service.ts` — **`swapEventSeats`**. **`releaseEventSeatsForBookedLines`** + **`markEventSeatsBookedAfterCheckout`** keep **`event_seat`** in sync.

**Routes / controller:** `booking.route.ts`, `booking.controller.ts`.

---

## Transaction details for the UI

**`GET /pos/booking/transaction/:transaction_id`** (`getBookingDetails`)

Additional / relevant fields for swap:

| Field | Use |
|-------|-----|
| **`payment_status`** | Must be **`PAID`** to swap. |
| **`is_swapped`**, **`is_refunded`** | Flags on **`transaction_master`**. |
| **`seat_line_items`** | Per sold event seat line: **`id`**, **`schedule_id`**, ticket class/type, **`unit_price`**, seat labels, etc. |
| **`swap_layout`** | **`schedule_id`**, **`event_config_id`**, **`layout_chart_id`** for the dashboard **`SeatLayoutStep`**. |
| **`swap_ticket_classes`** | When **`swap_layout.layout_chart_id`** is null: **id**, **name**, **unit_price** from event pricing (same ticket type + schedule as the booking) for class-only swap. |

**`reservation_items`** are filtered to **`is_deleted: false`** and **`is_active: true`** and may be **grouped** for display; clients should use **`seat_line_items`** for swap selection.

---

## Data model (Prisma)

| Piece | Notes |
|-------|--------|
| **`reservation_item_seat_status`** | **`SWAP`** on the replaced line; **`REFUND`** reserved for future partial-refund flows. |
| **`reservation_item.swap_from_id`** | New line points to the **old** `reservation_item` it replaced. |
| **`transaction_master.is_swapped`**, **`is_refunded`** | Swap sets **`is_swapped`**; refund workflows may set **`is_refunded`** separately. |

**Side effects on swap:** Old line **`SWAP`** + soft-deleted; new line **SOLD**; line tax scaled proportionally; **`reservation_item_tax`** / **`reservation_item_addons`** copied to the new line; existing **`booking_record`** (if any) is **updated in place** to **`reservation_item_id`** = new line and refreshed seat, ticket class, tax arrays, and pricing — **no new** **`booking_record`** row is inserted; **`event_seat`** grid updated (release old cells, book new).

---

## Dashboard flow (reference)

**Route:** `galaxy-dashboard/app/pos/success/[tr_id]/swap-seats/page.tsx`

1. Select lines from **`seat_line_items`**.
2. Pick replacements in **`SeatLayoutStep`** (`components/pos-ui/tickets/seat-layout.tsx`).
3. Confirm — **`POSServices.swapSeats`**.

**Seat cap:** The embed URL includes **`maxSeats`** (from **`SeatLayoutStep`** **`maxSelectableSeats`**). **`useSeatSelection`** enforces the limit; for a single seat, selecting another **replaces** the first.

**Pairing:** Current seats and layout selections are **sorted**, then paired **by index** (see dashboard doc for sort keys).

---

## Operational notes

- **Collect extra payment:** If **`delta_grand_total` > 0**, record payment in POS; this API does not charge a card.
- **Prisma:** Run **`npx prisma generate`** after migrations.
- **Layout missing:** Without **`swap_layout.layout_chart_id`**, the UI cannot embed the picker.

---

## Related files

| Area | Path |
|------|------|
| Service | `src/modules/pos/booking/booking.service.ts` |
| HTTP | `src/modules/pos/booking/booking.route.ts`, `booking.controller.ts` |
| Dashboard page | `galaxy-dashboard/app/pos/success/[tr_id]/swap-seats/page.tsx` |
| API helper | `galaxy-dashboard/lib/api/POSServices.ts` |
| Seat iframe | `galaxy-dashboard/components/pos-ui/tickets/seat-layout.tsx` |
