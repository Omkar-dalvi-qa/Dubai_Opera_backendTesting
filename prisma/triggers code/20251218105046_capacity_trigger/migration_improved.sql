-- IMPROVED VERSION: Capacity triggers with better concurrency handling
-- This file shows improvements - merge these changes into your main migration

-- Improvement 1: Add check constraint to prevent negative capacity (safety net)
-- This should be added to your schema or as a separate constraint
-- ALTER TABLE schedule_capacity_record 
-- ADD CONSTRAINT check_remaining_capacity_non_negative 
-- CHECK (remaining_capacity >= 0);

-- Improvement 2: Use SELECT FOR UPDATE to lock rows before updating
-- This ensures proper serialization of concurrent updates

-- Improved trigger function for reservation_item changes
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_item_change()
RETURNS TRIGGER AS $$
DECLARE
    reservation_status reservation_status;
    qty_old INTEGER := COALESCE(OLD.quantity, 0);
    qty_new INTEGER := COALESCE(NEW.quantity, 0);
    qty_delta INTEGER := 0;
    is_flexible_capacity BOOLEAN;
    capacity_rec RECORD;
BEGIN
    -- Find reservation status with row lock to prevent race conditions
    SELECT status INTO reservation_status
    FROM reservation
    WHERE id = COALESCE(NEW.reservation_id, OLD.reservation_id) 
      AND is_deleted = false
    FOR UPDATE;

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

    -- Lock and check if capacity is flexible for this schedule
    SELECT is_flexible INTO is_flexible_capacity
    FROM schedule_capacity_record
    WHERE schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id)
      AND product_id = COALESCE(NEW.product_id, OLD.product_id)
      AND ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id)
      AND is_deleted = false
    LIMIT 1
    FOR UPDATE; -- Lock the row to prevent concurrent modifications

    -- If flexible: update ALL ticket classes for this schedule
    -- If fixed: update only the specific ticket class
    IF is_flexible_capacity = true THEN
        -- For flexible capacity, lock ALL related rows first
        PERFORM 1 FROM schedule_capacity_record
        WHERE schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id)
          AND product_id = COALESCE(NEW.product_id, OLD.product_id)
          AND is_deleted = false
        FOR UPDATE; -- Lock all rows that will be updated
        
        -- Now update all classes for this schedule/product
        IF qty_delta > 0 THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + qty_delta,
                remaining_capacity = GREATEST(0, remaining_capacity - qty_delta), -- Prevent negative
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
        -- Row is already locked from the SELECT above
        IF qty_delta > 0 THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + qty_delta,
                remaining_capacity = GREATEST(0, remaining_capacity - qty_delta), -- Prevent negative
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

-- IMPORTANT RECOMMENDATIONS:
-- 
-- 1. ADD APPLICATION-LEVEL VALIDATION (CRITICAL):
--    Before inserting reservation_item, your application should:
--    - Check remaining_capacity >= requested_quantity
--    - Use SELECT FOR UPDATE in a transaction to lock the capacity row
--    - Only proceed if capacity is available
--
-- 2. ADD DATABASE CONSTRAINT:
--    ALTER TABLE schedule_capacity_record 
--    ADD CONSTRAINT check_remaining_capacity_non_negative 
--    CHECK (remaining_capacity >= 0);
--
-- 3. USE TRANSACTIONS IN YOUR APPLICATION:
--    All reservation creation should be in transactions with appropriate isolation level
--
-- 4. CONSIDER USING SERIALIZABLE ISOLATION:
--    For critical booking operations, use SERIALIZABLE isolation level
--    to prevent phantom reads and ensure consistency
