# MySQL + Prisma 7 — backend change checklist

Prisma schemas are configured for **MySQL** with **Prisma 7**. Application TypeScript still needs updates where it assumes PostgreSQL arrays or operators.

---

## Completed (schema & client)

| Item | Details |
|------|---------|
| `prisma/schema.prisma` | `provider = "mysql"`; scalar lists → `Json` |
| `prisma/fnb.prisma` | No changes required (`Json`, `@db.Text`, `@db.Decimal` already MySQL-safe) |
| `prisma/migrations/migration_lock.toml` | `provider = "mysql"` |
| `src/config/prisma.ts` | Prisma 7 + `PrismaMariaDb` adapter |
| `package.json` | `prisma@7.8`, `@prisma/client@7.8`, `@prisma/adapter-mariadb`, `mariadb` |

**Env:** `DATABASE_URL` must be MySQL, e.g. `mysql://user:pass@localhost:3306/opera_db`

**Migrations:** Existing SQL under `prisma/migrations/` is PostgreSQL. Use `npx prisma db push` on a new DB or create a fresh MySQL baseline migration.

---

## Schema: array fields now stored as `Json`

| Model | Fields |
|-------|--------|
| `users` | `languages` |
| `instructor_work_experience` | `description` |
| `product` | `days_of_week`, `prerequisites`, `learning_objectives`, `materials_included`, `materials_required`, `event_seo_keywords` |
| `course_module` | `learning_objectives`, `resources` |
| `course_session` | `session_dates`, `excluded_dates`, `days_of_week` |
| `schedule_template` | `used_dates` |
| `product_addon` | `days_of_week` |
| `event_pricing_sale_channel` | `distributor_ids` |
| `reservation` | `receipt_pdf_url`, `ticket_pdf_url` |
| `booking_record` | `addon_*`, `tax_*`, `payment_*`, `event_organiser_*`, `course_days`, `gift_card_*` |
| `terminal` | `product_types` |
| `voucher` | `blackout_dates`, `valid_days` |

**Read pattern:** `Array.isArray(value) ? value : []`  
**Write pattern:** pass normal JS arrays; Prisma stores them in JSON columns.

---

## 1. Prisma filters to replace (broken on `Json`)

| File | Issue |
|------|--------|
| `src/modules/v1/pos/booking/booking.service.ts` | `distributor_ids: { has: distributorId }` |
| `src/modules/v1/external-new/utils/schedule-sale-channel-access.ts` | `distributor_ids: { has: ... }` (3×) |
| `src/modules/v1/external-new/seat-layout/seat-layout.service.ts` | `distributor_ids: { has: ... }` |
| `src/modules/v1/dashboard/seat-layout/seat-layout.service.ts` | `distributor_ids: { has: ... }` |
| `src/modules/v1/dashboard/distributer/distributer.service.ts` | `distributor_ids: { has: ... }` |
| `src/modules/v1/external/external.service.ts` | `event_seo_keywords: { has: query }` |
| `src/modules/v1/external-new/search/search.service.ts` | `event_seo_keywords: { has: query }` |
| `src/modules/v1/course/course.service.ts` | `days_of_week: { hasSome: ... }` (4×) |
| `src/modules/v1/dashboard/addon-report/addon-report.service.ts` | `addon_names: { isEmpty: false }` |
| `src/modules/v1/cashcard/cashcard.service.ts` | `gift_card_*: { push: ... }` (4×) |

**Also:** `.includes()` on `distributor_ids` after load — `schedule-sale-channel-access.ts`, `seat-layout.service.ts` (dashboard).

---

## 2. Raw PostgreSQL SQL (rewrite for MySQL)

| File | PostgreSQL usage |
|------|------------------|
| `src/modules/v1/external/external.service.ts` | `array_to_string`, `ILIKE` |
| `src/modules/v1/external-new/organisers/organiser.service.ts` | `array_to_string`, `ILIKE` |
| `src/modules/v1/dashboard/giftcard-redeem-report/giftcard-redeem-report.service.ts` | `UNNEST`, `::numeric[]`, `array_length`, `ILIKE` |
| `src/modules/v1/dashboard/giftcard-buy-report/giftcard-buy-report.service.ts` | `UNNEST`, `array_length`, `ILIKE` |
| `src/modules/v1/pos/product/product.service.ts` | `::date`, `interval '1 day'` |

---

## 3. Files by domain (read/write `Json` array fields)

### Users & instructors

- `src/modules/v1/dashboard/users/users.service.ts`
- `src/modules/v1/dashboard/users/users.validator.ts`
- `src/modules/v1/dashboard/users/users.types.ts`

### Products & courses

- `src/modules/v1/dashboard/products/products.service.ts`
- `src/modules/v1/dashboard/products/products.validator.ts`
- `src/modules/v1/dashboard/products/products.types.ts`
- `src/modules/v1/pos/product/product.service.ts`
- `src/modules/v1/pos/schedule/schedule.service.ts`
- `src/modules/v1/pos/schedule/schedule.types.ts`
- `src/modules/v1/course/course.service.ts`
- `src/modules/v1/course/course.types.ts`
- `src/modules/v1/dashboard/course/roaster-v1/roaster.service.ts`

### Booking & POS

- `src/modules/v1/pos/booking/booking.service.ts`
- `src/modules/v1/pos/booking/booking.types.ts`
- `src/modules/v1/pos/booking/booking-upsert-voucher.ts`

### Vouchers

- `src/modules/v1/dashboard/voucherPromotion/voucher-promotion.service.ts`
- `src/modules/v1/dashboard/voucherPromotion/voucher-promotion.validator.ts`
- `src/modules/v1/dashboard/voucherPromotion/voucher-promotion.types.ts`
- `src/modules/v1/dashboard/voucherPromotion/voucher-promotion.mapper.ts`
- `src/modules/v1/pos/voucher-promotion/voucher-promotion.service.ts`
- `src/modules/v1/pos/voucher-promotion/voucher-promotion.types.ts`

### Terminal

- `src/modules/v1/dashboard/terminal/terminal.validator.ts`
- `src/modules/v1/dashboard/terminal/terminal.types.ts`

### External APIs

- `src/modules/v1/external/external.service.ts`
- `src/modules/v1/external-new/products/product.service.ts`
- `src/modules/v1/external-new/search/search.service.ts`
- `src/modules/v1/external-new/booking/booking.service.ts`
- `src/modules/v1/external-new/utils/schedule-sale-channel-access.ts`
- `src/modules/v1/external-new/seat-layout/seat-layout.service.ts`

### Reports

- `src/modules/v1/dashboard/transaction-report/transaction-report.service.ts`
- `src/modules/v1/dashboard/transaction-report-opera/transaction-report-opera.service.ts`
- `src/modules/v1/dashboard/refund-report/refund-report.service.ts`
- `src/modules/v1/dashboard/addon-report/addon-report.service.ts`
- `src/modules/v1/dashboard/bank-report/bank-report.service.ts`
- `src/modules/v1/dashboard/det-report/det-report.service.ts`
- `src/modules/v1/dashboard/giftcard-redeem-report/giftcard-redeem-report.service.ts`
- `src/modules/v1/dashboard/giftcard-buy-report/giftcard-buy-report.service.ts`

### Utils & PDF / email

- `src/utils/bookingConfirmed.email.ts`
- `src/utils/generateReceiptPdf.ts`
- `src/utils/generateTicketPdf.ts`
- `src/templates/ticket-pdf.ts`

### Cash card

- `src/modules/v1/cashcard/cashcard.service.ts`

---

## 4. Seeds

| File | Fields |
|------|--------|
| `prisma/seeds/course.seed.ts` | `days_of_week`, `prerequisites`, `learning_objectives`, `session_dates` |
| `prisma/seeds/courier-addon.seed.ts` | `days_of_week` |
| `prisma/seeds/addon.seed.ts` | `days_of_week` |
| `prisma/seeds/event.seed.ts` | `event_seo_keywords` |

Seeds can keep passing JS arrays; Prisma writes them as JSON.

---

## 5. FNB module

No backend code changes required for FNB-only models. Dashboard FNB services under `src/modules/v1/dashboard/fnb/` use standard Prisma types.

---

## 6. Suggested fix patterns

```ts
// Safe read from Json column
function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}
```

```ts
// Replace { has: id } on Json array — filter in app or use raw SQL:
// JSON_CONTAINS(column, CAST(id AS JSON), '$')
```

---

## 7. Priority order

1. Prisma filters & `push` updates (§1) — runtime errors on affected APIs  
2. Raw SQL reports (§2)  
3. `booking.service.ts` + `products.service.ts` (largest array usage)  
4. Reports, external APIs, utils  
5. Seeds (usually work as-is)

---

*Last updated: schema migrated to MySQL + Prisma 7; application code still pending per sections above.*
