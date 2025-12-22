-- ---------------------------------------------- first migration ----------------------------------------------
-- Remove ticket_type_id from schedule_capacity_record and update triggers for flexible capacity

-- Step 1: Drop the old unique constraint
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT IF EXISTS "unique_schedule_capacity_record_key";

-- Step 2: Drop the foreign key constraint on ticket_type_id
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT IF EXISTS "schedule_capacity_record_ticket_type_id_fkey";

-- Step 3: Merge duplicate records (same schedule/class but different ticket_type_id)
-- This step is already done by fix_duplicates.sql, but keeping for completeness
-- The duplicates should already be merged, so we can proceed to drop the column

-- Step 6: Drop the ticket_type_id column
ALTER TABLE "schedule_capacity_record" DROP COLUMN IF EXISTS "ticket_type_id";

-- Step 7: Create new unique constraint without ticket_type_id
ALTER TABLE "schedule_capacity_record" 
ADD CONSTRAINT "unique_schedule_capacity_record_key" 
UNIQUE ("business_unit_id", "product_id", "schedule_id", "ticket_class_id", "is_deleted");

-- Step 5: Update triggers to handle flexible capacity
DROP TRIGGER IF EXISTS reservation_item_capacity_trigger ON reservation_item;
DROP TRIGGER IF EXISTS reservation_status_update_trigger ON reservation;
DROP FUNCTION IF EXISTS update_capacity_on_reservation_item_change();
DROP FUNCTION IF EXISTS update_capacity_on_reservation_status_change();

-- Trigger function for reservation_item changes (handles flexible capacity)
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_item_change()
RETURNS TRIGGER AS $$
DECLARE
    reservation_status reservation_status;
    qty_old INTEGER := COALESCE(OLD.quantity, 0);
    qty_new INTEGER := COALESCE(NEW.quantity, 0);
    qty_delta INTEGER := 0;
    is_flexible_capacity BOOLEAN;
BEGIN
    -- Find reservation status
    SELECT status INTO reservation_status
    FROM reservation
    WHERE id = COALESCE(NEW.reservation_id, OLD.reservation_id) AND is_deleted = false;

    IF reservation_status IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Only affect capacity for ACTIVE / ON_HOLD reservations
    IF reservation_status NOT IN ('ACTIVE', 'ON_HOLD') THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    qty_delta := qty_new - qty_old;

    IF qty_delta = 0 THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Check if capacity is flexible for this schedule
    SELECT is_flexible INTO is_flexible_capacity
    FROM schedule_capacity_record
    WHERE schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id)
      AND product_id = COALESCE(NEW.product_id, OLD.product_id)
      AND ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id)
      AND is_deleted = false
    LIMIT 1;

    -- If flexible: update ALL ticket classes for this schedule
    -- If fixed: update only the specific ticket class
    IF is_flexible_capacity = true THEN
        -- Update all classes for this schedule/product
        IF qty_delta > 0 THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + qty_delta,
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                is_deleted = false;
        ELSE
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity + qty_delta),
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                is_deleted = false;
        END IF;
    ELSE
        -- Fixed capacity: update only the specific ticket class
        IF qty_delta > 0 THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + qty_delta,
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                is_deleted = false;
        ELSE
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity + qty_delta),
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                is_deleted = false;
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger function for reservation status changes (handles flexible capacity)
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_status_change()
RETURNS TRIGGER AS $$
DECLARE
    item RECORD;
    is_flexible_capacity BOOLEAN;
BEGIN
    -- Only proceed if status actually changed
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    -- For each reservation_item of this reservation
    FOR item IN
        SELECT
            ri.quantity,
            ri.schedule_id,
            ri.product_id,
            ri.ticket_class_id
        FROM reservation_item ri
        WHERE ri.reservation_id = NEW.id
    LOOP
        -- Check if capacity is flexible for this schedule
        SELECT is_flexible INTO is_flexible_capacity
        FROM schedule_capacity_record
        WHERE schedule_id = item.schedule_id
          AND product_id = item.product_id
          AND ticket_class_id = item.ticket_class_id
          AND is_deleted = false
        LIMIT 1;

        -- Case 1: To CONVERTED => everything becomes SOLD
        IF NEW.status = 'CONVERTED' THEN
            IF is_flexible_capacity = true THEN
                -- Update all classes for this schedule
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                    sold_capacity      = sold_capacity + item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    is_deleted     = false;
            ELSE
                -- Update only this class
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                    sold_capacity      = sold_capacity + item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    ticket_class_id = item.ticket_class_id AND
                    is_deleted     = false;
            END IF;

        -- Case 2: To CANCELLED or EXPIRED => release back to remaining
        ELSIF NEW.status IN ('CANCELLED', 'EXPIRED') THEN
            IF OLD.status IN ('ACTIVE', 'ON_HOLD') THEN
                -- reserved -> remaining
                IF is_flexible_capacity = true THEN
                    UPDATE schedule_capacity_record
                    SET
                        reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        is_deleted     = false;
                ELSE
                    UPDATE schedule_capacity_record
                    SET
                        reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        ticket_class_id = item.ticket_class_id AND
                        is_deleted     = false;
                END IF;
            ELSIF OLD.status = 'CONVERTED' THEN
                -- sold -> remaining
                IF is_flexible_capacity = true THEN
                    UPDATE schedule_capacity_record
                    SET
                        sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        is_deleted     = false;
                ELSE
                    UPDATE schedule_capacity_record
                    SET
                        sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        ticket_class_id = item.ticket_class_id AND
                        is_deleted     = false;
                END IF;
            END IF;

        -- Case 3: From CANCELLED/EXPIRED back to ACTIVE/ON_HOLD => remaining -> reserved
        ELSIF OLD.status IN ('CANCELLED', 'EXPIRED') AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
            IF is_flexible_capacity = true THEN
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    remaining_capacity = remaining_capacity - item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    is_deleted     = false;
            ELSE
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    remaining_capacity = remaining_capacity - item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    ticket_class_id = item.ticket_class_id AND
                    is_deleted     = false;
            END IF;

        -- Case 4: From CONVERTED back to ACTIVE/ON_HOLD => sold -> reserved
        ELSIF OLD.status = 'CONVERTED' AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
            IF is_flexible_capacity = true THEN
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    is_deleted     = false;
            ELSE
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    ticket_class_id = item.ticket_class_id AND
                    is_deleted     = false;
            END IF;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate triggers
CREATE TRIGGER reservation_item_capacity_trigger
    AFTER INSERT OR UPDATE OR DELETE ON reservation_item
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_item_change();

CREATE TRIGGER reservation_status_update_trigger
    AFTER UPDATE OF status ON reservation
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_status_change();



-- ---------------------------------------------- second migration ----------------------------------------------

-- Add check constraints to prevent negative capacity values
-- This ensures data integrity and prevents overbooking scenarios

-- Constraint to prevent negative remaining capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_remaining_capacity_non_negative"
CHECK ("remaining_capacity" >= 0);

-- Constraint to prevent negative reserved capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_reserved_capacity_non_negative"
CHECK ("reserved_capacity" >= 0);

-- Constraint to prevent negative sold capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_sold_capacity_non_negative"
CHECK ("sold_capacity" >= 0);
