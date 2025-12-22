# Concurrency Analysis: Capacity Trigger Safety

## Current State: Are Your Triggers Safe?

### ✅ What's SAFE:

1. **PostgreSQL UPDATE is atomic**: Each `UPDATE schedule_capacity_record SET reserved_capacity = reserved_capacity + qty_delta` is atomic at the row level
2. **Automatic row locking**: PostgreSQL automatically locks rows during UPDATE operations
3. **Transaction isolation**: If your application uses transactions, operations are isolated

### ⚠️ What's RISKY:

#### 1. **No Pre-Booking Validation (CRITICAL)**

**Problem**: Your triggers run AFTER the reservation_item is inserted. This means:

- Two users can both insert reservation_items when only 1 ticket remains
- Both triggers will execute and update capacity, leading to negative `remaining_capacity`
- **Result**: Overbooking occurs

**Example Race Condition:**

```
Time    User A                          User B                          Capacity
-------------------------------------------------------------------------------
T1      SELECT remaining_capacity = 1   -                               remaining = 1
T2      -                               SELECT remaining_capacity = 1   remaining = 1
T3      INSERT reservation_item (qty=1) -                               remaining = 1
T4      -                               INSERT reservation_item (qty=1) remaining = 1
T5      Trigger: remaining = 1 - 1 = 0  -                               remaining = 0
T6      -                               Trigger: remaining = 0 - 1 = -1 remaining = -1 ❌
```

#### 2. **Flexible Capacity Contention**

**Problem**: When `is_flexible = true`, the trigger updates ALL ticket classes for a schedule. If multiple users book different classes simultaneously:

- Multiple rows are locked and updated
- Higher contention and potential for deadlocks
- More complex locking scenarios

#### 3. **No Constraint to Prevent Negative Capacity**

**Problem**: There's no database constraint preventing `remaining_capacity < 0`, so:

- Overbooking can occur silently
- Data integrity issues accumulate over time
- Hard to detect and fix

## Solutions

### Solution 1: Add Application-Level Validation (REQUIRED)

**Before inserting reservation_item, check capacity in your application code:**

```typescript
// Pseudo-code example
async function createReservationItem(payload) {
  return await prisma.$transaction(
    async tx => {
      // 1. Lock the capacity record
      const capacity = await tx.$queryRaw`
      SELECT remaining_capacity, is_flexible
      FROM schedule_capacity_record
      WHERE schedule_id = ${payload.schedule_id}
        AND product_id = ${payload.product_id}
        AND ticket_class_id = ${payload.ticket_class_id}
        AND is_deleted = false
      FOR UPDATE SKIP LOCKED; -- Or FOR UPDATE for strict serialization
    `;

      if (!capacity) {
        throw new Error('Capacity record not found');
      }

      // 2. Check if capacity is available
      if (capacity.is_flexible) {
        // For flexible: check total remaining across all classes
        const totalRemaining = await tx.$queryRaw`
        SELECT SUM(remaining_capacity) as total
        FROM schedule_capacity_record
        WHERE schedule_id = ${payload.schedule_id}
          AND product_id = ${payload.product_id}
          AND is_deleted = false
        FOR UPDATE;
      `;

        if (totalRemaining < payload.quantity) {
          throw new Error('Insufficient capacity');
        }
      } else {
        // For fixed: check specific class
        if (capacity.remaining_capacity < payload.quantity) {
          throw new Error('Insufficient capacity');
        }
      }

      // 3. Only now insert the reservation_item
      // The trigger will update capacity, but we've already validated
      return await tx.reservation_item.create({
        data: payload,
      });
    },
    {
      isolationLevel: 'Serializable', // Strongest isolation level
    },
  );
}
```

### Solution 2: Add Database Constraint

Add a check constraint to prevent negative capacity (safety net):

```sql
ALTER TABLE schedule_capacity_record
ADD CONSTRAINT check_remaining_capacity_non_negative
CHECK (remaining_capacity >= 0);
```

**Note**: This will cause INSERT/UPDATE to fail if capacity goes negative, but it's better than silent overbooking.

### Solution 3: Improve Triggers with Explicit Locking

Use `FOR UPDATE` in triggers to ensure proper serialization (see `migration_improved.sql`).

### Solution 4: Use Serializable Isolation Level

For critical booking operations, use `SERIALIZABLE` isolation level:

- Prevents phantom reads
- Ensures highest consistency
- May cause more transaction retries (handle in application)

```typescript
await prisma.$transaction(
  async tx => {
    // Your booking logic
  },
  {
    isolationLevel: 'Serializable',
    timeout: 5000, // Prevent indefinite waits
  },
);
```

## Recommendation Priority

1. **HIGH PRIORITY**: Implement application-level capacity validation BEFORE inserting reservation_items
2. **HIGH PRIORITY**: Add database constraint to prevent negative capacity
3. **MEDIUM PRIORITY**: Improve triggers with explicit locking (FOR UPDATE)
4. **LOW PRIORITY**: Use Serializable isolation level (may impact performance)

## Testing Concurrent Bookings

Test your system with concurrent requests:

```bash
# Use a tool like Apache Bench or write a test script
# Simulate 100 concurrent booking requests for the same schedule with only 10 tickets available
# Verify that exactly 10 bookings succeed and capacity is correct
```

## Summary

**Current triggers are partially safe but NOT sufficient for production**:

- ✅ Updates are atomic
- ❌ No pre-booking validation
- ❌ Can allow overbooking
- ❌ No protection against negative capacity

**Action Required**: Implement application-level validation with proper locking before the triggers run.
