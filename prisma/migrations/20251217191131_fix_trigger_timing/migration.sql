-- Fix trigger timing - move from reservation to reservation_item operations
-- This ensures the trigger fires when reservation_items are created/updated, not just when reservations are created

-- Drop the existing trigger and function first
DROP TRIGGER IF EXISTS reservation_status_capacity_trigger ON reservation;
DROP FUNCTION IF EXISTS update_schedule_capacity_on_reservation_status_change();

-- Create updated trigger function that fires on reservation_item operations
CREATE OR REPLACE FUNCTION update_schedule_capacity_on_reservation_item_change()
RETURNS TRIGGER AS $$
DECLARE
    capacity_change INTEGER := 0;
    old_quantity INTEGER := 0;
    new_quantity INTEGER := 0;
    reservation_status reservation_status;
    item_record RECORD;
BEGIN
    -- Get the reservation status
    SELECT status INTO reservation_status
    FROM reservation
    WHERE id = COALESCE(NEW.reservation_id, OLD.reservation_id) AND is_deleted = false;

    -- If reservation not found or deleted, skip
    IF reservation_status IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Determine capacity change based on reservation status
    CASE reservation_status
        WHEN 'ACTIVE' THEN capacity_change := -1;  -- reduce capacity
        WHEN 'ON_HOLD' THEN capacity_change := -1; -- reduce capacity
        WHEN 'EXPIRED' THEN capacity_change := 1;  -- add back capacity
        WHEN 'CANCELLED' THEN capacity_change := 1; -- add back capacity
        WHEN 'CONVERTED' THEN capacity_change := -1; -- reduce capacity
        ELSE capacity_change := 0;
    END CASE;

    -- Handle INSERT operations
    IF TG_OP = 'INSERT' THEN
        new_quantity := NEW.quantity;
        old_quantity := 0;
    -- Handle UPDATE operations
    ELSIF TG_OP = 'UPDATE' THEN
        new_quantity := NEW.quantity;
        old_quantity := OLD.quantity;
    -- Handle DELETE operations
    ELSIF TG_OP = 'DELETE' THEN
        new_quantity := 0;
        old_quantity := OLD.quantity;
    END IF;

    -- Calculate net quantity change
    capacity_change := capacity_change * (new_quantity - old_quantity);

    -- If no net change, exit early
    IF capacity_change = 0 THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Update capacity for this reservation item
    -- Match on schedule_id, product_id, ticket_class_id (no ticket_type_id as per previous change)
    SELECT
        scr.business_unit_id,
        scr.organization_id
    INTO item_record
    FROM schedule_capacity_record scr
    WHERE scr.schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
          scr.product_id = COALESCE(NEW.product_id, OLD.product_id) AND
          scr.ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
          scr.is_deleted = false
    LIMIT 1;

    -- If capacity record found, update it
    IF item_record.business_unit_id IS NOT NULL THEN
        -- Update remaining_capacity and reserved_capacity based on capacity_change
        IF capacity_change < 0 THEN
            -- Reducing capacity: increase reserved, decrease remaining
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + ABS(capacity_change),
                remaining_capacity = remaining_capacity - ABS(capacity_change),
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        ELSIF capacity_change > 0 THEN
            -- Adding capacity back: decrease reserved, increase remaining
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity - capacity_change),
                remaining_capacity = remaining_capacity + capacity_change,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        END IF;

        -- Handle CONVERTED status: update sold_capacity
        IF reservation_status = 'CONVERTED' AND TG_OP IN ('INSERT', 'UPDATE') THEN
            UPDATE schedule_capacity_record
            SET
                sold_capacity = sold_capacity + new_quantity,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        ELSIF reservation_status = 'CONVERTED' AND TG_OP = 'DELETE' THEN
            UPDATE schedule_capacity_record
            SET
                sold_capacity = GREATEST(0, sold_capacity - old_quantity),
                updated_at = NOW()
            WHERE
                schedule_id = OLD.schedule_id AND
                product_id = OLD.product_id AND
                ticket_class_id = OLD.ticket_class_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create the updated trigger that fires on reservation_item operations
CREATE TRIGGER reservation_item_capacity_trigger
    AFTER INSERT OR UPDATE OR DELETE ON reservation_item
    FOR EACH ROW
    EXECUTE FUNCTION update_schedule_capacity_on_reservation_item_change();
