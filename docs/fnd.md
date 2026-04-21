# FNB (Food & Beverage / Recipe) — Route model & project mapping

This note ties the **legacy FNB reference** (`FNB_FOOD_BEVERAGE_RECIPE_REFERENCE.md` from the Brij backend) to **how HTTP routes are organized in this repo** (`nuvio_event` backend). It is a **design / orientation** document: FNB domain APIs are **not implemented here yet**; the data model draft lives in `prisma/fnd.prisma`.

---

## 1. Source reference (legacy Brij)

The reference extracts routes from Express files such as:

| Area | Legacy file(s) | Role |
|------|----------------|------|
| Broad POS + admin FNB | `posfnbroutes.js`, `pos_FnB_Routes.js`, `appFoodAndBeveragesRoutes.js`, `new_fnb_app_route.js`, `fnbAppV2Routes.js` | POS checkout, app flows, some paths that call “admin” handlers |
| “Microservice admin” modules | `ModifierRecipeRoutes`, `rawMaterialsRoutes`, `rawMaterialCategoriesRoutes`, `FnbMenuCopyRoutes` | Inventory, modifiers, menu copy — **mounted under `/api/admin`** in that codebase |
| External consumer API | `foodAndBeveragesRoute` (under external) | Public / partner catalog & booking — **mounted under `/api/external/fnb`** |

### 1.1 How final URLs were built (legacy)

From the reference:

- Root `index` mounted several FNB route files on **`/`** (so paths like `/raw-material`, `/fnb_items`, `/pos/admin/...` appeared at the **host root** for that server).
- **`/api/fnb-app/v2`** mounted the v2 FNB app routes.
- Microservices router mounted:
  - **`/api/admin`** → modifier/recipe, raw materials, categories, menu copy.
  - **`/api/external`** → external bundle, which then mounted **`/fnb`** for food & beverage.

So the **mental model** in the reference is:

| Layer | Typical legacy prefix | Who uses it |
|-------|------------------------|-------------|
| **External** | `/api/external/...` (e.g. `/api/external/fnb/...`) | Websites, aggregators, partners; often key/token gated |
| **POS** | `/pos/admin/...`, `/pos/...` | In-venue POS / handheld; often session + shift + cinema scoped |
| **Admin / dashboard** | `/api/admin/...` and many root paths like `/raw-material`, `/recipes` | Back-office configuration, inventory, procurement |

Some routes are **duplicated** across layers (same controller, e.g. reserve FNB items from POS **and** external) — the reference calls that out explicitly.

---

## 2. This project (`nuvio_event` backend) — actual route mounting

### 2.1 Global prefix

In `src/app.ts` the v1 API is mounted at:

```text
/endpoint/v1
```

### 2.2 Top-level segments (`src/routes/v1/index.ts`)

| Segment | Express mount | Purpose in this product |
|---------|----------------|-------------------------|
| **`/dashboard`** | `router.use('/dashboard', dashboardRoutes)` | Authenticated **dashboard** APIs: orgs, products, events, pricing, terminals, uploads, etc. (`src/modules/v1/dashboard/...`) |
| **`/pos`** | `router.use('/pos', posRoutes)` | **POS** session, schedules, booking, products, terminals, print engine, etc. (`src/modules/v1/pos/...`) |
| **`/external`** | `router.use('/external', externalRoutes)` | **External** integrations: access-key auth, public/partner flows (seat layout, business units, booking, organiser APIs, …) (`src/modules/v1/external/...`) |
| Other | `/auth`, `/payment`, `/courses`, loyalty on `/`, etc. | Shared concerns |

So **fully qualified** examples look like:

```text
/endpoint/v1/dashboard/products/...
/endpoint/v1/pos/booking/...
/endpoint/v1/external/business-units
```

### 2.3 POS sub-routers (`src/modules/v1/pos/index.ts`)

Under `/endpoint/v1/pos` you get, among others:

| Path prefix | Module |
|-------------|--------|
| `/session` | POS session |
| `/schedule` | Schedules |
| `/product` | POS product surface |
| `/booking` | Booking / checkout |
| `/terminal`, `/terminal-apps` | Devices & terminal apps |
| `/print-engine` | Printing |
| `/voucher-promotion`, `/customer`, `/common`, `/denomination` | Supporting POS features |

### 2.4 External router (`src/modules/v1/external/external.route.ts`)

- Seat layout and related public endpoints may appear **before** `verifyExternalAccessKey`.
- Most routes sit **after** `verifyExternalAccessKey` (external access key required).

This matches the idea of **“external”** in the reference: a separate surface with its own auth, rate limits (`externalRateLimit` in `routes/v1/index.ts`), and stable partner-facing paths.

---

## 3. Mapping legacy FNB concepts → this repo’s three surfaces

When porting FNB behavior from the reference, use this mapping:

| Legacy idea | Typical legacy path pattern (from reference) | Target in **this** codebase |
|-------------|-----------------------------------------------|-------------------------------|
| **Admin / inventory / recipes / procurement** | `/api/admin/...`, root paths like `/raw-material`, `/recipes`, `/purchase_orders` | **`/endpoint/v1/dashboard/...`** — new FNB modules should live under `src/modules/v1/dashboard/fnb/` (or similar), registered from `dashboard/index.ts` |
| **POS FNB sale / reservation / refund** | `/pos/admin/...`, `/pos/...` | **`/endpoint/v1/pos/...`** — e.g. `pos/fnb/...` under `src/modules/v1/pos/` |
| **Public / partner FNB catalog & orders** | `/api/external/fnb/...` | **`/endpoint/v1/external/fnb/...`** — new routes in `external.route.ts` or `external/fnb/*.route.ts` included from there |

Keep the **same separation of concerns** as the reference:

- **Dashboard**: master data, stock, PO, recipes, item cost, wastage config.
- **POS**: fast paths for listing items, reserving, completing payment, refunds tied to shifts/sessions.
- **External**: limited, key-authenticated catalog and transaction endpoints for web/partners.

---

## 4. Data model in this repo

- Draft schema: **`prisma/fnd.prisma`** (loaded together with `schema.prisma` via `prisma.config.ts` → `schema: 'prisma'`).
- No migrations or runtime services are wired yet; treat `fnd.prisma` as the target relational shape for the APIs below.

---

## 5. Proposed dashboard FNB API (for approval — **not implemented**)

This section lists **dashboard-only** routes to add under the same auth and style as existing dashboard modules (`verifyUserToken`, `validateRequest`, handlers in `src/modules/v1/dashboard/...`).

### 5.1 Conventions

| Item | Proposal |
|------|----------|
| **Base URL** | `/endpoint/v1/dashboard/fnb` |
| **Auth** | `verifyUserToken` on all routes (same as `products`, `price-cards`, etc.) |
| **Scope** | Body/query includes `organization_id` where required; optional **`business_unit_id`** (or `active_bu_id` query) when data is BU-scoped, consistent with the rest of the dashboard |
| **IDs** | Path params use numeric `:id` unless noted |
| **Soft delete** | Prefer `PUT`/`PATCH` with `is_deleted` / `is_active` rather than hard `DELETE`, matching common patterns in this codebase |
| **Code layout** | Suggested package: `src/modules/v1/dashboard/fnb/` with `fnb.route.ts` mounting sub-routers, or split files: `fnb-catalog.route.ts`, `fnb-inventory.route.ts`, `fnb-procurement.route.ts`, `fnb-pricing.route.ts` — register once in `src/modules/v1/dashboard/index.ts` as `router.use('/fnb', fnbRoutes)` |

Below, paths are written **relative to** `/endpoint/v1/dashboard` (i.e. they start with `/fnb/...`).

---

### 5.2 Catalog — categories, stations, VIP

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/food-categories` | `fnd_food_category` | List/filter by `organization_id`, parent, active |
| `POST` | `/fnb/food-categories` | `fnd_food_category` | Create |
| `GET` | `/fnb/food-categories/:id` | `fnd_food_category` | Detail |
| `PUT` | `/fnb/food-categories/:id` | `fnd_food_category` | Update |
| `GET` | `/fnb/food-categories/:id/content` | `fnd_category_content` | Localized content rows |
| `PUT` | `/fnb/food-categories/:id/content` | `fnd_category_content` | Replace/upsert translations |
| `GET` | `/fnb/stations` | `fnd_station` | FNB prep / pickup stations |
| `POST` | `/fnb/stations` | `fnd_station` | Create |
| `PUT` | `/fnb/stations/:id` | `fnd_station` | Update |
| `GET` | `/fnb/vip-programs` | `fnd_vip` | VIP FNB rules |
| `POST` | `/fnb/vip-programs` | `fnd_vip` | Create |
| `PUT` | `/fnb/vip-programs/:id` | `fnd_vip` | Update |

---

### 5.3 Units of measure & conversions

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/units-of-measurement` | `fnd_unit_of_measurement` | List by org |
| `POST` | `/fnb/units-of-measurement` | `fnd_unit_of_measurement` | Create |
| `PUT` | `/fnb/units-of-measurement/:id` | `fnd_unit_of_measurement` | Update |
| `GET` | `/fnb/unit-conversions` | `fnd_unit_conversion` | List |
| `POST` | `/fnb/unit-conversions` | `fnd_unit_conversion` | Create |
| `PUT` | `/fnb/unit-conversions/:id` | `fnd_unit_conversion` | Update |

---

### 5.4 Raw materials & categories

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/raw-material-categories` | `fnd_raw_material_category` | List |
| `POST` | `/fnb/raw-material-categories` | `fnd_raw_material_category` | Create |
| `PUT` | `/fnb/raw-material-categories/:id` | `fnd_raw_material_category` | Update |
| `GET` | `/fnb/raw-materials` | `fnd_raw_material` | List + query filters: `category_id`, `code`, `is_active` (`true` / `false`) |
| `POST` | `/fnb/raw-materials` | `fnd_raw_material` | Create |
| `GET` | `/fnb/raw-materials/:id` | `fnd_raw_material` | Detail |
| `PUT` | `/fnb/raw-materials/:id` | `fnd_raw_material` | Update |
| `POST` | `/fnb/raw-materials/:id/uom-from-material` | *service* | Legacy parity: resolve UOM for RM (see `getUomFromRawMaterial`) |

---

### 5.5 Vendors, linking, and rates

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/vendors` | `fnd_vendor` | List |
| `POST` | `/fnb/vendors` | `fnd_vendor` | Create |
| `PUT` | `/fnb/vendors/:id` | `fnd_vendor` | Update |
| `GET` | `/fnb/raw-material-vendors` | `fnd_raw_material_vendor` | List mappings |
| `POST` | `/fnb/raw-material-vendors` | `fnd_raw_material_vendor` | Create link |
| `PUT` | `/fnb/raw-material-vendors/:id` | `fnd_raw_material_vendor` | Update (default vendor, active) |
| `GET` | `/fnb/vendor-rates` | `fnd_vendor_rate` | Filter by mapping / RM |
| `POST` | `/fnb/vendor-rates` | `fnd_vendor_rate` | Create |
| `PUT` | `/fnb/vendor-rates/:id` | `fnd_vendor_rate` | Update |

---

### 5.6 Recipes & recipe lines

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/recipes` | `fnd_recipe` | List |
| `POST` | `/fnb/recipes` | `fnd_recipe` | Create header |
| `GET` | `/fnb/recipes/:id` | `fnd_recipe` | Detail + lines |
| `PUT` | `/fnb/recipes/:id` | `fnd_recipe` | Update header |
| `PUT` | `/fnb/recipes/:id/items` | `fnd_recipe_item` | Replace ingredient lines (batch) |

---

### 5.7 Modifiers (categories & mappings)

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/modifier-categories` | `fnd_modifier_category` | List |
| `POST` | `/fnb/modifier-categories` | `fnd_modifier_category` | Create |
| `PUT` | `/fnb/modifier-categories/:id` | `fnd_modifier_category` | Update |
| `GET` | `/fnb/items/:itemId/modifier-mappings` | `fnd_modifier_mapping` | Per menu item |
| `PUT` | `/fnb/items/:itemId/modifier-mappings` | `fnd_modifier_mapping` | Replace mappings |
| `GET` | `/fnb/items/:itemId/modifier-alternates` | `fnd_modifier_alternate_item_mapping` | Alternate items |
| `PUT` | `/fnb/items/:itemId/modifier-alternates` | `fnd_modifier_alternate_item_mapping` | Replace rows |

---

### 5.8 Menu items (FNB items), content, combos, customizations

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/items` | `fnd_item` | List (category, recipe, active) |
| `POST` | `/fnb/items` | `fnd_item` | Create |
| `GET` | `/fnb/items/:id` | `fnd_item` | Detail |
| `PUT` | `/fnb/items/:id` | `fnd_item` | Update |
| `GET` | `/fnb/items/:id/content` | `fnd_item_content` | Localized content |
| `PUT` | `/fnb/items/:id/content` | `fnd_item_content` | Upsert |
| `GET` | `/fnb/customizations` | `fnd_customization` | Master list |
| `POST` | `/fnb/customizations` | `fnd_customization` | Create |
| `PUT` | `/fnb/customizations/:id` | `fnd_customization` | Update |
| `GET` | `/fnb/items/:id/customization-mappings` | `fnd_customization_mapping` | |
| `PUT` | `/fnb/items/:id/customization-mappings` | `fnd_customization_mapping` | Replace |
| `GET` | `/fnb/items/:id/combo-components` | `fnd_combo_mapping` | Combo children |
| `PUT` | `/fnb/items/:id/combo-components` | `fnd_combo_mapping` | Replace |

---

### 5.9 Pricing — cost, rate cards, sell price, dynamic rules

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/items/:id/cost-prices` | `fnd_item_cost_price` | By BU |
| `POST` | `/fnb/items/:id/cost-prices` | `fnd_item_cost_price` | Add row |
| `PUT` | `/fnb/cost-prices/:id` | `fnd_item_cost_price` | Update |
| `GET` | `/fnb/rate-cards` | `fnd_rate_card` | List |
| `POST` | `/fnb/rate-cards` | `fnd_rate_card` | Create |
| `PUT` | `/fnb/rate-cards/:id` | `fnd_rate_card` | Update |
| `PUT` | `/fnb/rate-cards/:id/splits` | `fnd_rate_card_split` | Replace splits |
| `GET` | `/fnb/prices` | `fnd_price` | Filter item / rate card / BU |
| `POST` | `/fnb/prices` | `fnd_price` | Create sell price row |
| `PUT` | `/fnb/prices/:id` | `fnd_price` | Update |
| `GET` | `/fnb/prices/:id/additions` | `fnd_price_addition_setting` | Extra charges |
| `PUT` | `/fnb/prices/:id/additions` | `fnd_price_addition_setting` | Replace |
| `GET` | `/fnb/dynamic-pricing-rules` | `fnd_dynamic_pricing` | List |
| `POST` | `/fnb/dynamic-pricing-rules` | `fnd_dynamic_pricing` | Create |
| `PUT` | `/fnb/dynamic-pricing-rules/:id` | `fnd_dynamic_pricing` | Update |

---

### 5.10 Procurement — purchase orders, invoices

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/purchase-orders` | `fnd_purchase_order` | List + status filters |
| `POST` | `/fnb/purchase-orders` | `fnd_purchase_order` + lines | Create with `fnd_purchase_order_item` |
| `GET` | `/fnb/purchase-orders/:id` | `fnd_purchase_order` | Detail + lines |
| `PUT` | `/fnb/purchase-orders/:id` | `fnd_purchase_order` | Update header/lines |
| `POST` | `/fnb/purchase-orders/:id/approve` | *workflow* | Approves PO (writes history) |
| `GET` | `/fnb/purchase-orders/:id/history` | `fnd_purchase_order_history` | Audit trail |
| `GET` | `/fnb/invoices` | `fnd_invoice` | List |
| `POST` | `/fnb/invoices` | `fnd_invoice` + `fnd_invoice_item` | Create |
| `GET` | `/fnb/invoices/:id` | `fnd_invoice` | Detail |
| `PUT` | `/fnb/invoices/:id` | `fnd_invoice` | Update |

---

### 5.11 Stores, stock-in, stock, transfers, logs

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/stores` | `fnd_store_management` | List |
| `POST` | `/fnb/stores` | `fnd_store_management` | Create |
| `PUT` | `/fnb/stores/:id` | `fnd_store_management` | Update |
| `GET` | `/fnb/stock` | `fnd_stock` | On-hand by store / RM |
| `PUT` | `/fnb/stock/:id` | `fnd_stock` | Adjust if allowed |
| `GET` | `/fnb/stock-in` | `fnd_stock_in` | GRN / receipts |
| `POST` | `/fnb/stock-in` | `fnd_stock_in` | Create from PO or manual |
| `PUT` | `/fnb/stock-in/:id` | `fnd_stock_in` | Correct |
| `GET` | `/fnb/transfer-stock-logs` | `fnd_transfer_stock_log` | List |
| `POST` | `/fnb/transfer-stock` | `fnd_transfer_stock_log` | Create transfer |
| `POST` | `/fnb/physical-stock` | `fnd_physical_stock` | Snapshot / count |
| `GET` | `/fnb/stock-logs` | `fnd_stock_log` | Audit |
| `GET` | `/fnb/stock-deduction-logs` | `fnd_stock_deduction_log` | Tied to sales later |

---

### 5.12 Wastage & goods return

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/wastage` | `fnd_wastage` | List |
| `POST` | `/fnb/wastage` | `fnd_wastage` | Create header |
| `PUT` | `/fnb/wastage/:id` | `fnd_wastage` | Update |
| `PUT` | `/fnb/wastage/:id/lines` | `fnd_item_wastage_log`, `fnd_wastage_stock` | Item + stock impact |
| `GET` | `/fnb/goods-returns` | `fnd_goods_return` | List |
| `POST` | `/fnb/goods-returns` | `fnd_goods_return` | Create |

---

### 5.13 Reporting (dashboard views of FNB sales)

Read-only aggregates for back office (align with legacy `fnbtransactions`, `fnb_wastages`, etc.):

| Method | Path | Maps to (prisma) | Notes |
|--------|------|------------------|--------|
| `GET` | `/fnb/transactions` | `fnd_transaction` | Filter by date, BU, status |
| `GET` | `/fnb/transactions/:id` | `fnd_transaction` + lines | Includes `fnd_sub_transaction`, splits |
| `POST` | `/fnb/transactions/export` | *service* | CSV/PDF optional later |

---

### 5.14 Implementation checklist

1. **Done:** Route names match §5 (nested `/fnb/items/:itemId/...` for modifier routes; `/fnb/items/:id/...` for the rest).
2. **Done:** `router.use('/fnb', fnbRoutes)` in `src/modules/v1/dashboard/index.ts`.
3. **Pending (ops):** Apply a Prisma migration (or `db push`) so `fnd_*` tables exist for the models in `prisma/fnd.prisma`.
4. **Optional:** Add Joi body schemas per route and automated tests.

**Extra detail routes (not in every table above):** `GET` by id is implemented where it helps the UI (e.g. `vendors/:id`, `modifier-categories/:id`, `stations/:id`, `vip-programs/:id`, `raw-material-categories/:id`).

---

## 6. POS & external (out of scope for this approval doc)

- **POS** FNB routes: `/endpoint/v1/pos/fnb/...` — specify in a follow-up doc once dashboard is locked.
- **External** FNB routes: `/endpoint/v1/external/fnb/...` — same.

---

**Document status:** Dashboard section **§5** routes are **implemented** under `src/modules/v1/dashboard/fnb/` (feature folders + `index.ts`). Access is gated by `verifyUserToken`, `verifyOrganizationHasFnb` (`organization.has_fnb`), and org-scoped services. `POST /fnb/transactions/export` returns **501** until CSV/PDF is added.
