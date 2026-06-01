# UUID v7 migration (reservation + customer)

Run **reservation** and **customer** migrations in one maintenance window so FKs stay consistent.

## Order of operations

### 1. Phase A (online)

```bash
# Apply column-add SQL (MySQL)
mysql ... < prisma/migrations/manual_reservation_uuid_v7/migration.sql
mysql ... < prisma/migrations/manual_customer_uuid_v7/migration.sql

# Backfill UUIDs
npx ts-node -r tsconfig-paths/register scripts/migrate-reservation-uuid-v7.ts
npx ts-node -r tsconfig-paths/register scripts/migrate-customer-uuid-v7.ts
```

Verify no NULL `new_id` / `new_*_id` on required relations.

### 2. Phase B (maintenance window)

1. Drop FKs, swap `customer` PK, rename child `customer_id` columns (see `manual_customer_uuid_v7/phase-b-cutover.sql`).
2. Drop FKs, swap `reservation` PK, rename child `reservation_id` columns (see `manual_reservation_uuid_v7` notes).
3. `npx prisma generate`
4. Deploy backend

### 3. Map tables (optional, keep one release)

- `reservation_id_map` — old INT → new UUID
- `customer_id_map` — old INT → new UUID

`det_customer_id` on `customer` stays INT (external DET id).
