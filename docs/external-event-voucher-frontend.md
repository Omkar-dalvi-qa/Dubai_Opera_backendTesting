# External website: event vouchers and promotions (frontend integration)

This document describes how to integrate **voucher / promotion** flows end-to-end using the **external distributor** APIs. It matches the intended website journey: seat selection (preview) → create reservation → apply on cart → add-ons → payments with incremental validation.

For backend concepts (voucher types, POS behaviour), see [pos-voucher-promotions.md](./pos-voucher-promotions.md).

---

## Base URL and authentication

| Item | Value |
|------|--------|
| API prefix | `{API_ORIGIN}/endpoint/v1/external` |
| Auth | JWT in header **`X-Access-Key-Secret`** or query **`access_key_secret`** (see `verifyExternalAccessKey` in `backend/src/middleware/externalAuth.ts`) |
| Response envelope | Success responses use `success: true`, `message`, `data`, `timestamp` (see `responseMiddleware`). Errors use `success: false` with an HTTP error status. |

All routes under `/external` after the seat-layout public routes require a valid external JWT.

---

## Endpoints used in the voucher flow

| Step | Method | Path | Purpose |
|------|--------|------|---------|
| Apply or preview offer | `POST` | `/events/apply-offer` | Apply voucher to a **real** reservation, or **preview** discounted seat prices before a reservation exists. |
| Remove or preview remove | `POST` | `/events/remove-voucher` | Remove voucher from a reservation, or **preview** undiscounted seat prices in cart-only mode. |
| Validate only (no side effects) | `POST` | `/events/validate-apply-offer` | Re-run the same rules as apply-offer **without** mutating state; use on the payments step as the user adds email, phone, or bank/card details. |
| Create / update reservation | `POST` | `/events/reservation` | Persist the cart after the user proceeds from seat selection. |
| Refresh reservation | `GET` | `/events/reservation/:reservation_id` | Load canonical totals, items, and seats after apply/remove (wraps `BookingService.getReservationById`). |
| Add-ons | `GET` | `/events/reservation/:reservation_id/addons` | Add-ons for the event cart (normal add-ons flow). |

TypeScript-friendly payload/response shapes live in `backend/src/modules/v1/external/external.types.ts` (`ExternalApplyOfferPayload`, `ExternalRemoveVoucherPayload`, `ExternalValidateApplyOfferResponse`, etc.).

---

## Request body rules (shared validation)

### `POST /events/apply-offer` and `POST /events/validate-apply-offer`

Validated by `externalApplyOfferBodySchema` in `external.validator.ts`.

| Field | Required | Notes |
|-------|----------|--------|
| `slug` | Yes | Event product slug. |
| `voucher_code` | Yes | Code the user entered. |
| `reservation_id` | No | If present and positive → **reservation mode**. If omitted → **preview mode** (requires `schedule_id` + non-empty `selected_seats`). |
| `schedule_id` | Preview only | Required when `reservation_id` is omitted. |
| `selected_seats` | Preview only | Non-empty array; same conceptual shape as POS hold / external seat payloads (e.g. class can be expressed via `screen_seat_type_id` or POS hold fields — see validator comment: `pos_hold_ticket_class_id`, `pos_hold_ticket_type_id`, `pos_hold_product_id`). |
| `customer_email`, `customer_phone` | No | Optional on apply; **validate-apply-offer** uses them in preview and merges them over reservation email/phone in reservation mode for per-user / limit checks. |
| `card_first6`, `card_last4` | Conditional | Must be **both** set or **both** omitted. If set, must be exactly **6** and **4** digits respectively. |
| `bank_id` | Bank offers | **Optional** for **BANK_OFFER**. If omitted, the server infers the bank from `card_first6` / `card_last4` and the voucher’s configured `voucher_bank_offer` + BIN rows (first matching bank by `voucher_bank_offer.id`; if the voucher has no BIN ranges, the first linked bank). You may still send `bank_id` when it matches a bank on the voucher — it will be used as-is. |

### `POST /events/remove-voucher`

Validated by `externalRemoveVoucherBodySchema`: same **preview vs reservation** split (`reservation_id` vs `schedule_id` + `selected_seats`). **`voucher_code`** identifies which offer you intend to remove (must match server expectations for the active offer when removing from a reservation).

---

## Phase 1 — Seat selection (no reservation yet)

There is **no** `reservation_id`. The backend runs **synthetic / preview** pricing.

### 1. Apply voucher (preview)

**Request:** `POST /events/apply-offer` with `slug`, `voucher_code`, `schedule_id`, `selected_seats` (and for **BANK_OFFER**: **`card_first6`**, **`card_last4`**; **`bank_id`** optional — inferred server-side when omitted).

**Success response (`data`):** `mode: 'preview'` plus:

- `product`, `schedule_id`, `voucher` (metadata)
- `summary`: `{ sub_total, discount_amount, grand_total }`
- `selected_seats`: each seat enriched with:
  - `screen_seat_type_id` (resolved class)
  - `original_price`
  - `discount_allocated`
  - `discounted_price`
  - Plus any fields you originally sent on each seat object (spread preserved where applicable)

**Frontend actions:**

1. Replace or merge your in-memory **selected seats** with `data.selected_seats` so UI shows per-seat discounts.
2. Drive line totals and footer from `data.summary`.
3. Store `voucher_code` (and card digits for bank offers if used) so you can call **remove** and later **apply again** after `POST /events/reservation`.

**Errors:** HTTP **4xx** with message body (e.g. invalid voucher, temporal rules, BIN mismatch). Preview does **not** return `ExternalValidateApplyOfferResponse`; only **validate-apply-offer** uses that shape.

### 2. Remove voucher (preview)

**Request:** `POST /events/remove-voucher` with `slug`, `voucher_code`, `schedule_id`, `selected_seats`.

**Success (`data`):** `mode: 'preview'` with `selected_seats[].actual_price` (undiscounted), `summary` with `discount_amount: 0`, and optional `schedule` context for price resolution.

**Frontend actions:** Update seats and totals from the response; clear any “applied voucher” UI state.

### 3. Proceed to reservation

When the user confirms seats (with or without a previewed voucher):

1. **`POST /events/reservation`** — create the open cart (`reservation_id` in response per your existing integration). Use the same `items`, `selected_seats`, and customer fields your flow already requires.
2. **`POST /events/apply-offer`** again with **`reservation_id`** and the same `slug`, `voucher_code` (for **BANK_OFFER**: **`card_first6`** / **`card_last4`**; **`bank_id`** optional). This runs the real POS **`applyVoucher`** path (no `mode: 'preview'`).

**Success (`data`) in reservation mode:** `mode: 'applied'` plus POS-shaped payload, including:

- `discount_details`, `voucher_info`
- `reservation_info`: `{ reservation_id, sub_total, tax_amount, discount_amount, grand_total }`

**Important:** `applyVoucher` **rejects** if a voucher is already locked/applied on that reservation. If the user already had a preview-only state, the reservation starts without an offer until this call succeeds.

3. **`GET /events/reservation/:reservation_id`** — refresh the full reservation for UI sync.

**Frontend note on `GET` reservation:** `data.summary.discount` is currently returned as an **empty array** from `getReservationById` — it is not populated with voucher breakdown. Rely on **per-line `price`** on reservation items and **`sub_total` / `grand_total`** after apply, and/or keep **voucher metadata** from the last successful `apply-offer` response for display.

4. Only after the above succeeds, navigate to the **Add-ons** page.

---

## Phase 2 — Add-ons page

Use **`GET /events/reservation/:reservation_id/addons`** and your existing add-on selection UX. No voucher-specific calls are required here unless your product rules say otherwise.

---

## Phase 3 — Payments page (incremental validation)

When a voucher is **already applied** on the reservation, the user may still change **email**, **phone**, or **bank/card** details. Those fields can change eligibility (per-user limits, bank BIN rules, etc.).

### 1. Call validate (read-only)

**Request:** `POST /events/validate-apply-offer` with the **same body shape as apply-offer**, including:

- `slug`, `voucher_code`
- `reservation_id` (payments step always has a reservation)
- Current **`customer_email`**, **`customer_phone`**, and for bank offers **`card_first6`**, **`card_last4`** (and optional **`bank_id`** — same inference as apply-offer when omitted)
- You do **not** need `selected_seats` / `schedule_id` when `reservation_id` is set (reservation mode).

**Response:** HTTP **200** with `success: true`; business outcome is inside **`data`** (`ExternalValidateApplyOfferResponse`):

| Field | Meaning |
|-------|--------|
| `valid` | If `false`, treat the current combination as **not** allowed to keep the offer as-is. |
| `mode` | `reservation_voucher_applied` / `reservation_no_voucher` / `preview` (payments usually sees the first two). |
| `code` | Machine-readable reason (see table below). |
| `issues` | Human-readable messages. |
| `requires_remove_voucher` | `true` when another voucher is on the cart and conflicts with the requested `voucher_code`. |
| `applied_voucher` | Snapshot of the voucher on the reservation when relevant. |
| `preview` | Only in preview mode when `valid` and validation succeeds; includes `summary` + enriched seats (same idea as apply-offer preview). |

**Frontend actions:**

- Debounce calls (e.g. 300–500 ms) while the user types card digits or email.
- If **`valid === false`** and the user had an offer applied that is now invalid, call **`POST /events/remove-voucher`** with `reservation_id`, `slug`, and the **`voucher_code`** of the applied offer, then **`GET /events/reservation/:id`** to refresh totals.
- If **`requires_remove_voucher`** / code **`DIFFERENT_VOUCHER_APPLIED`**: user is trying to validate a **different** code than the one applied — remove the current voucher (or have them explicitly switch) before applying the new code.

### 2. Typical `code` values from validate (non-exhaustive)

| `code` | Typical UI handling |
|--------|---------------------|
| `DIFFERENT_VOUCHER_APPLIED` | Another voucher is on the reservation; remove it or align `voucher_code` with what is applied. |
| `VOUCHER_RULES_FAILED` | Show `issues[0]`; if the applied offer is no longer valid for updated customer/bank data, remove voucher and refresh reservation. |
| `BANK_OFFER_INCOMPLETE` / `MISSING_CARD` / `INVALID_CARD` | Prompt for complete card fields (`card_first6` / `card_last4`) before treating the offer as safe. |
| `BANK_NOT_RESOLVED` | Card digits did not match any configured BIN bank for this voucher (or voucher has no bank rows). |
| `BIN_MISMATCH` / `BANK_OFFER_NOT_ELIGIBLE` | Card or bank not eligible; remove voucher if one was applied and refresh. |
| `REDEMPTION_LIMIT` | Limits exceeded for this customer/time window. |
| `MISSING_FIELDS`, `EVENT_NOT_FOUND`, `VOUCHER_NOT_FOUND`, `RESERVATION_NOT_FOUND`, … | Fix input or show not-found messaging. |

---

## Bank offers (`BANK_OFFER`) checklist

| Context | `bank_id` | `card_first6` + `card_last4` |
|---------|-----------|------------------------------|
| Preview apply / validate | Optional (inferred from card + voucher BINs, else first linked bank) | Required (6 + 4 digits) |
| Reservation apply | Optional (same inference) | Required |
| Preview / reservation **non**-bank voucher | Omit | Omit both |

---

## Flow summary (mermaid)

```mermaid
flowchart TD
  subgraph seats_no_res["Seat selection (no reservation)"]
    A[POST apply-offer preview] --> B[Update seats and pricing from data]
    B --> C{User removes voucher?}
    C -->|Yes| D[POST remove-voucher preview]
    D --> B
    C -->|No| E[User proceeds]
  end

  E --> F[POST events/reservation]
  F --> G[POST apply-offer with reservation_id]
  G --> H[GET events/reservation/:id]
  H --> I[Add-ons page]

  subgraph payments["Payments page"]
    J[User edits email / phone / card] --> K[POST validate-apply-offer]
    K --> L{data.valid?}
    L -->|No| M[POST remove-voucher + GET reservation]
    L -->|Yes| N[Keep offer; continue checkout]
  end
```

---

## Practical checklist for frontend engineers

1. **Single source of seat pricing in preview:** After apply-offer preview, treat **`data.selected_seats`** as authoritative for `discounted_price` / `original_price` until remove or reservation is created.
2. **Two apply-offer modes:** Branch on presence of `reservation_id` — preview JSON vs `{ mode: 'applied', ... }`.
3. **After any successful apply/remove on a real reservation:** Always **`GET /events/reservation/:id`** before relying on totals in the next screen.
4. **Payments re-validation:** Use **validate-apply-offer** only (no mutation); on failure, **remove-voucher** then refresh GET.
5. **Do not assume `summary.discount` on GET reservation** carries voucher rows; use apply/validate responses and line `price` where needed.
6. **Idempotency / double apply:** Second `apply-offer` with a second code while one is active will fail at POS layer — use validate + explicit remove UX first.

---

## Related source files

| Area | File |
|------|------|
| Apply / remove / validate logic | `backend/src/modules/v1/external/external.service.ts` |
| Routes | `backend/src/modules/v1/external/external.route.ts` |
| Joi schemas | `backend/src/modules/v1/external/external.validator.ts` |
| Types | `backend/src/modules/v1/external/external.types.ts` |
| External reservation GET guard + delegate | `external.service.ts` → `getReservationDetails` → `bookingService.getReservationById` |
| POS apply/remove contracts | `backend/src/modules/v1/pos/voucher-promotion/voucher-promotion.types.ts` (`ApplyVoucherResponse`, `RemoveVoucherResponse`) |
