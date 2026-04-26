# POS vouchers and promotions

This document describes how vouchers and promotions work on the Point of Sale (POS): the database model, the POS voucher-promotion HTTP API, and the dashboard POS UI (`ticket-action-bar` and `order-context`). It follows the path from opening the discount drawer through validation, apply, and optional removal.

## Scope and base URL

- **HTTP prefix**: `GET|POST|DELETE /v1/pos/voucher-promotion/...` (mounted under `v1` → `pos` → `voucher-promotion`; see `backend/src/modules/v1/pos/index.ts` and `backend/src/routes/v1/index.ts`).
- **Auth**: All routes use `verifyUserToken` and `requireActivePosSession`. Without an active POS session, clients typically receive **403** with `NO_ACTIVE_POS_SESSION` (the dashboard `api-service` may redirect to open session).
- **Validation**: Request bodies and params are validated with Joi in `voucher-promotion.validator.ts`.

---

## Data model (Prisma)

Relevant models live in `backend/prisma/schema.prisma` (roughly lines 3612–3964). Summary:

| Concept | Model / enum | Role on POS |
|--------|----------------|-------------|
| Issuing bank | `bank` | Listed for bank-offer flows; linked to offers via `voucher_bank_offer`. |
| BIN ranges | `bank_bin_ranges`, `voucher_bank_offer_bin_range` | Optional card BIN rules: if configured, the card’s first 6 (and sometimes last 4) must match an active range for that bank-offer link. |
| Card networks | `card_networks`, `bank_card_networks`, `voucher_bank_offer_card_network` | Card-network associations exist in schema; POS apply/validate paths described here center on **bank + BIN + last4** as implemented in `voucher-promotion.service.ts`. |
| Voucher | `voucher` | Core promotion: `voucher_type` (`AMOUNT`, `BXGY`, `BANK_OFFER`), `voucher_status`, value fields, validity windows, limits, `is_price_card_based`, etc. |
| Where it applies | `voucher_applicability_scope` | Organization-scoped rows (product, ticket class/type, sale channel, price card, business unit). Drives which reservation lines count for the offer. |
| Bank link | `voucher_bank_offer` | Connects a `BANK_OFFER` voucher to a `bank_id`, with optional BIN and card-network junctions. |
| Redemption / audit | `voucher_redemption`, `voucher_audit_log`, `voucher_notification*` | Broader lifecycle; POS apply path primarily touches reservation totals and `offers_log`. |
| POS booking record | `offers_log` | One row per apply attempt: `LOCKED` → `APPLIED` on success, or failure paths; stores discount amount, optional `metadata` (e.g. bank-offer snapshot, price-card rollback). `OfferBookingStatus` enum. |

**Enums** used in this area include `VoucherType`, `VoucherValueType`, `VoucherStatus`, `BogoType`, `RedemptionStatus`, `OfferBookingStatus`.

---

## POS voucher-promotion API

Implementation: `backend/src/modules/v1/pos/voucher-promotion/` (`route.ts`, `controller.ts`, `service.ts`, `validator.ts`, `types.ts`).

### `GET /banks`

- **Purpose**: Active, non-deleted banks for the issuing-bank dropdown.
- **Service**: `listBanks()` — `prisma.bank.findMany` with `is_deleted: false`, `is_active: true`, ordered by name.
- **Response**: Array of `{ id, name }` (`BankListItem`).

### `GET /offers/:reservation_id`

- **Purpose**: List **all** vouchers that could apply to the current cart, split into `bank_offers` and `other_offers`.
- **Service**: `getOffers(params, user)`.
- **High-level logic**:
  1. `cleanupExpiredLocks` — sets stale `offers_log` rows with `booking_status: LOCKED` older than 15 minutes to `EXPIRED`.
  2. Loads the reservation with non-deleted `reservation_items` (product, ticket class/type, schedule: date, sale channel, price card).
  3. Requires a **single** business unit across all items; otherwise returns empty grouped offers.
  4. Uses **`reservation.created_at`** as `reservationDate` and derives **day of week** from it for temporal checks.
  5. Queries `voucher` rows: `ACTIVE`, not deleted, date window covering `reservationDate`, `business_unit_id` matching the cart, and organization applicability (`voucher_applicabilities` scoped to the user’s organization, or vouchers with no applicability rows).
  6. For each candidate, runs `validateVoucherForReservation` (throws on failure → voucher dropped).
  7. Maps survivors with `mapVoucherToOffer` (includes `bank_ids` from `voucherBankOffers`) and `groupOffersByType` (`BANK_OFFER` vs everything else).

**Important**: `getOffers` does **not** require card data. Bank offers appear in the list if reservation-level rules pass; **card/BIN eligibility** is enforced later via `POST /offers/by-bank-card` and again on `apply`.

### `POST /offers/by-bank-card`

- **Body** (`getOffersByBankCardBodySchema`): `bank_id` (positive integer), `card_first6` (exactly 6 digits), `card_last4` (exactly 4 digits).
- **Purpose**: Return only vouchers of type `BANK_OFFER` that are valid for **this bank + card pattern**, still subject to temporal rules. Used by POS to know which `voucher_id`s are safe to enable after “validate card”.
- **Service**: `getOffersByBankAndCard`:
  - Loads `BANK_OFFER` vouchers linked to `bank_id`, active, not expired (by calendar day), organization applicability as in `getOffers`.
  - For each voucher, checks temporal eligibility (`isVoucherTemporallyEligible`).
  - **BIN**: If the bank-offer has **any** active BIN ranges, `cardMatchesBankBins` must pass; if **no** BIN ranges are configured on those rows, **any** card is accepted for BIN purposes.
  - Returns `groupOffersByType` (typically bank offers in `bank_offers`; `other_offers` may be empty in practice for this query).

### `POST /apply/:reservation_id`

- **Params**: `reservation_id` (non-negative integer).
- **Body** (`applyVoucherSchema`): at least one of `voucher_id` or `voucher_code`. Optional: `card_number` (must match `^\d{6}xxxx\d{4}$` if sent), `bank_id`, `card_first6`, `card_last4` (required together for `BANK_OFFER` on the server).
- **Service**: `applyVoucher` inside a **Prisma transaction**.

Sequence:

1. **Expired locks**: `cleanupExpiredLocks` again.
2. **Single voucher per reservation**: If any `offers_log` exists for this reservation with `booking_status` in `LOCKED` or `APPLIED`, throws (prevents double apply).
3. **Reservation**: Loaded with items; same business-unit guard as `getOffers`.
4. **Voucher**: Loaded by `voucher_id` or `code`; must be `ACTIVE` and have `business_unit_id` matching the cart’s single BU.
5. **Per-user lock** (email/phone on reservation): If the same voucher is already `LOCKED`/`APPLIED`/`COMPLETED` for another `offers_log` with matching email or phone, throws.
6. **`BANK_OFFER`**: Requires `bank_id`, `card_first6`, `card_last4`. Assembles `123456xxxx1234` and ensures `card_number` (if provided) matches. Re-runs eligibility by calling **`getOffersByBankAndCard`** and requires the voucher to appear in the combined list (same rules as the validate endpoint).
7. **`offers_log`**: Creates a row with `booking_status: LOCKED` (POS user, customer snapshot from reservation, offer code/name).
8. **`validateVoucherForReservation`**: Full rules (status, dates, blackouts, days, time window, applicability to lines, min cart/subtotal, redemption limits, etc.—see service from `validateVoucherForReservation` onward).
9. **Price-card vouchers**: If `is_price_card_based` and voucher type is one of the supported combinations, captures a rollback snapshot, **reprices** reservation lines, refreshes `sub_total` / `tax_amount` from repricing.
10. **Discount**: Computes eligible lines, `computeDiscountAmount`, updates `reservation.discount_amount`, `grand_total` (and `sub_total`/`tax_amount` when repriced).
11. **Metadata**: For bank offers, stores `bank_offer_checkout` snapshot; for price-card flow, stores `price_card_voucher_rollback` on `offers_log`.
12. Updates `offers_log` to `APPLIED` with `value_type` and `discount_amount`.
13. Returns `ApplyVoucherResponse`: `discount_details`, `voucher_info` (includes `is_price_card_based`), `reservation_info` (subtotal, tax, discount, grand total).

### `DELETE /remove/:reservation_id`

- **Purpose**: Remove the applied voucher from the reservation.
- **Service**: `removeVoucher`:
  - Finds latest applied-like `offers_log` for the reservation.
  - If voucher was **price-card based**, restores line pricing from `metadata.price_card_voucher_rollback` when present, else reprices to “natural” schedule pricing; zeros discount and recomputes totals.
  - Otherwise clears `discount_amount` and resets `grand_total` from existing subtotal/tax.
  - Sets `offers_log.booking_status` to `CANCELLED`.

---

## Frontend: API client

File: `dashboard/lib/api/POSServices.ts`.

| Method | HTTP |
|--------|------|
| `getOfferList(reservation_id)` | `GET /pos/voucher-promotion/offers/:reservation_id` |
| `getBanksList()` | `GET /pos/voucher-promotion/banks` |
| `getOffersByBankCard({ bank_id, card_first6, card_last4 })` | `POST /pos/voucher-promotion/offers/by-bank-card` |
| `applyDiscount(reservation_id, payload)` | `POST /pos/voucher-promotion/apply/:reservation_id` |
| `removeDiscount(reservation_id)` | `DELETE /pos/voucher-promotion/remove/:reservation_id` |

`ApplyDiscountPayload` mirrors the backend body: `reservation_id`, optional `voucher_id`, `voucher_code`, optional `card_number` (`123456xxxx1234`), optional `bank_id`, `card_first6`, `card_last4`.

---

## Frontend: order context

File: `dashboard/components/pos-ui/order-context.tsx`.

### Types

- **`Discount`**: `voucher_id`, `code`, `name`, `description`, amounts/percent, `value_type`, optional `voucher_type` (e.g. `BANK_OFFER`), optional `bank_ids` from API.
- **`BankOfferApplyExtras`**: `{ bankId, cardFirst6, cardLast4 }` — must stay consistent with what was used for validate/apply.

### `getOfferList()`

When called (e.g. when the discount drawer opens and a reservation exists):

1. Calls `POSServices.getOfferList(reservation_id)`.
2. On success, maps `data.bank_offers` to `bankOffers` state with `voucher_type: "BANK_OFFER"` forced; maps `data.other_offers` to `otherOffers` preserving `voucher_type`.
3. Sets combined `offerList` for legacy flows (e.g. code lookup).

### `applyDiscount(discount, cardNumber?, bankOfferExtras?)`

1. Builds POST body: numeric `voucher_id` when present; `voucher_code` from `discount.code` when non-empty; for `BANK_OFFER`, sends `card_number` (masked) when provided and sends `bank_id`, `card_first6`, `card_last4` from `bankOfferExtras`.
2. Calls `POSServices.applyDiscount`.
3. On failure: toast with `response.message`, returns `false`.
4. On success:
   - Reads `reservation_info`, `voucher_info`, `discount_details`.
   - Detects price-card-based display via `voucher_info.is_price_card_based` or `discount_details.discount_basis === "PRICE_CARD"`.
   - Prefers **`getReservationById`** to refresh the full reservation; merges `summary.discount` with a single entry (`discount_name`, `discount_amount`, optional `is_price_card_based`).
   - Falls back to patching current reservation `summary` from `reservation_info` if refresh fails.
   - Success toast with server message; returns `true`.

### `removeDiscount()`

Calls `DELETE .../remove/:id`, then refreshes reservation (or patches summary) to clear discount lines—used from the cart UI (`ticket-cart.tsx`).

---

## Frontend: discount drawer (`ticket-action-bar.tsx`)

The sheet **“Apply Discount or Voucher”** (roughly lines 1815–2025) orchestrates UX on top of `useOrder()`.

### Opening the drawer

- **Apply Discount** action opens `discountDrawerOpen`.
- Effects when the drawer opens:
  - **`getOfferList()`** if `reservation.reservation_id` exists (loads `bankOffers` / `otherOffers`).
  - **`getBanksList()`** populates issuing-bank `Select`.
  - Temp selection is synced from `selectedDiscount`; code field cleared.
- When the drawer **closes**, local bank/card state resets: `selectedBankId`, `cardFirst6`, `cardLast4`, `enteredCardNumber`, `validVoucherIdsForCard`, pending validation flags.

### Bank issuer + card controls (`bankIssuerCardControls`)

- Grid: **Issuing bank** (required for bank flows), **First 6**, **Last 4**, **Validate** (badge icon button).
- `enteredCardNumber` is derived as `` `${cardFirst6}xxxx${cardLast4}` `` when both segments are valid (used when applying bank offers).

### Validate card (`handleValidateCardOffers`)

1. Validates bank selected and 6+4 digit patterns (toasts on error).
2. `POSServices.getOffersByBankCard({ bank_id, card_first6, card_last4 })`.
3. On success, collects **all** `voucher_id`s from both `data.bank_offers` and `data.other_offers` into `validVoucherIdsForCard` (string array). Empty set is allowed (toast explains no matching offers).
4. If the current `tempSelectedDiscount` is a `BANK_OFFER` whose id is not in that set, selection is cleared.

### Listing and selecting offers

- **Bank offers** (`bankOffers.length > 0`): Renders `bankIssuerCardControls` and a list of `filteredBankOffers` (when a bank is selected in the dropdown, offers are filtered to those whose `bank_ids` includes that bank).
- Each bank offer **button** is **disabled** until `validVoucherIdsForCard !== null` **and** the offer’s `voucher_id` is in that list—so users must validate the card before selecting a bank offer.
- **Other offers**: Always clickable; `handleSelectDiscount` sets `tempSelectedDiscount` and clears code; non-bank clears card fields.

### Applying the selected offer (`handleApplySelected`)

1. For `BANK_OFFER`, requires `bankApplyExtrasForApply()` (bank + valid 6+4) and requires current voucher id ∈ `validVoucherIdsForCard`; otherwise toasts (missing bank/card or “validate your card”).
2. **Customer gate**: If reservation has no `customer_name` / `email` / `phone`, sets `pendingDiscount`, `pendingCardNumber`, `pendingBankExtras`, opens **customer dialog** instead of applying immediately.
3. If customer exists on reservation: `applyDiscount(tempSelectedDiscount, enteredCardNumber, bankExtras)`. On success: `setSelectedDiscount`, close drawer; on failure clears temp selection.

### Customer dialog follow-up

- When the customer dialog **closes** with form data filled, `updateReservationCustomer` runs then `applyDiscount` with pending discount and bank extras—same success path (set selected, close discount drawer).

### Enter code (`handleApplyCode`)

1. Trims input; if it matches a **bank offer** code, shows a **warning**: use Bank Offers + card flow (no direct code apply for that path).
2. If it matches an **other** offer, builds a `Discount` from the list and either applies immediately (if customer on reservation) or opens customer dialog with `pendingDiscount` (no bank extras for pure code path from `otherOffers`).
3. If no match, warns code not in current list.

### Sticky “Apply Discount” button

- Shown when `tempSelectedDiscount` has a name.
- Disabled for `BANK_OFFER` when extras are missing, `validVoucherIdsForCard` is null, or id not in validated set—mirrors `handleApplySelected` guards.

---

## End-to-end flows (summary)

### A. Non–bank-offer (AMOUNT / BXGY / etc.)

1. User opens discount drawer → `GET /offers/:reservation_id` → lists under **Other Offers**.
2. User selects offer → **Apply Discount** → `POST /apply/:id` with `voucher_id` (and optionally `voucher_code`).
3. If no customer on reservation, customer dialog first, then apply.
4. Backend validates, may reprice lines, updates reservation + `offers_log`.
5. Frontend refreshes reservation summary and shows success toast.

### B. Bank offer

1. Drawer opens → offers + banks loaded.
2. User picks issuing bank, enters first 6 and last 4 → **Validate** → `POST /offers/by-bank-card` → `validVoucherIdsForCard` populated.
3. Only matching bank offers become selectable; user selects one → **Apply Discount**.
4. `POST /apply/:id` includes `voucher_id`, `bank_id`, `card_first6`, `card_last4`, and `card_number` in masked form.
5. Backend re-checks via `getOffersByBankAndCard`, then full `validateVoucherForReservation`, then persists discount and `offers_log` metadata.

### C. Typed voucher code (non-bank)

1. User types code matching an **other** offer → Apply → same as (A) with both id/code in payload as built by `applyDiscount`.

### D. Remove voucher

1. From cart, user removes discount → `removeDiscount()` → `DELETE /remove/:reservation_id` → reservation totals and lines restored per voucher type.

---

## Type reference (backend responses)

See `ApplyVoucherResponse`, `RemoveVoucherResponse`, and `Offer` in `voucher-promotion.types.ts` for exact response shapes the POS consumes (`discount_details`, `voucher_info`, `reservation_info`, grouped offers with `bank_ids`, `is_price_card_based`, applicability arrays, etc.).

---

## Files index

| Area | Path |
|------|------|
| Routes / controller / service / validators / types | `backend/src/modules/v1/pos/voucher-promotion/` |
| POS router mount | `backend/src/modules/v1/pos/index.ts` |
| Schema | `backend/prisma/schema.prisma` (bank / voucher / `offers_log` section) |
| HTTP client | `dashboard/lib/api/POSServices.ts` |
| State + apply/remove | `dashboard/components/pos-ui/order-context.tsx` |
| Discount UI | `dashboard/components/pos-ui/tickets/ticket-action-bar.tsx` |
| Remove from cart | `dashboard/components/pos-ui/tickets/ticket-cart.tsx` |

This should be enough for engineers to trace any POS voucher issue from UI state through `POSServices` to `VoucherPromotionService` and Prisma.
