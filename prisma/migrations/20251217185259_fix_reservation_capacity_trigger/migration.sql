-- Fix the reservation capacity trigger to handle both INSERT and UPDATE operations properly

-- Drop the existing trigger and function first
DROP TRIGGER IF EXISTS reservation_status_capacity_trigger ON reservation;
DROP FUNCTION IF EXISTS update_schedule_capacity_on_reservation_status_change();

-- Create corrected trigger function that handles INSERT and UPDATE operations
CREATE OR REPLACE FUNCTION update_schedule_capacity_on_reservation_status_change()
RETURNS TRIGGER AS $$
DECLARE
    capacity_change INTEGER := 0;
    old_status_effect INTEGER := 0;
    new_status_effect INTEGER := 0;
    item_record RECORD;
BEGIN
    -- Handle INSERT operations
    IF TG_OP = 'INSERT' THEN
        -- For new reservations, apply the effect of the new status
        CASE NEW.status
            WHEN 'ACTIVE' THEN capacity_change := -1;  -- reduce capacity
            WHEN 'ON_HOLD' THEN capacity_change := -1; -- reduce capacity
            WHEN 'EXPIRED' THEN capacity_change := 1;  -- add back capacity
            WHEN 'CANCELLED' THEN capacity_change := 1; -- add back capacity
            WHEN 'CONVERTED' THEN capacity_change := -1; -- reduce capacity
            ELSE capacity_change := 0;
        END CASE;
    -- Handle UPDATE operations
    ELSIF TG_OP = 'UPDATE' THEN
        -- Only proceed if status actually changed
        IF OLD.status = NEW.status THEN
            RETURN NEW;
        END IF;

        -- Determine the effect of the old status (reverse it)
        CASE OLD.status
            WHEN 'ACTIVE' THEN old_status_effect := 1;  -- was reducing capacity, so add back
            WHEN 'ON_HOLD' THEN old_status_effect := 1; -- was reducing capacity, so add back
            WHEN 'EXPIRED' THEN old_status_effect := -1; -- was adding back capacity, so reduce
            WHEN 'CANCELLED' THEN old_status_effect := -1; -- was adding back capacity, so reduce
            WHEN 'CONVERTED' THEN old_status_effect := 1; -- was reducing capacity, so add back
            ELSE old_status_effect := 0;
        END CASE;

        -- Determine the effect of the new status
        CASE NEW.status
            WHEN 'ACTIVE' THEN new_status_effect := -1;  -- now reducing capacity
            WHEN 'ON_HOLD' THEN new_status_effect := -1; -- now reducing capacity
            WHEN 'EXPIRED' THEN new_status_effect := 1;  -- now adding back capacity
            WHEN 'CANCELLED' THEN new_status_effect := 1; -- now adding back capacity
            WHEN 'CONVERTED' THEN new_status_effect := -1; -- now reducing capacity
            ELSE new_status_effect := 0;
        END CASE;

        -- Calculate net capacity change
        capacity_change := old_status_effect + new_status_effect;
    END IF;

    -- If there's no net change, exit early
    IF capacity_change = 0 THEN
        RETURN NEW;
    END IF;

    -- Update capacity for each reservation item
    FOR item_record IN
        SELECT
            ri.quantity,
            ri.schedule_id,
            ri.product_id,
            ri.ticket_class_id,
            ri.ticket_type_id,
            scr.business_unit_id,
            scr.organization_id
        FROM reservation_item ri
        JOIN schedule_capacity_record scr ON
            scr.schedule_id = ri.schedule_id AND
            scr.product_id = ri.product_id AND
            scr.ticket_class_id = ri.ticket_class_id AND
            scr.ticket_type_id = ri.ticket_type_id AND
            scr.is_deleted = false
        WHERE ri.reservation_id = NEW.id AND ri.is_deleted = false
    LOOP
        -- Update remaining_capacity and reserved_capacity based on capacity_change
        IF capacity_change < 0 THEN
            -- Reducing capacity (ACTIVE, ON_HOLD, CONVERTED): increase reserved, decrease remaining
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + ABS(capacity_change) * item_record.quantity,
                remaining_capacity = remaining_capacity - ABS(capacity_change) * item_record.quantity,
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                ticket_type_id = item_record.ticket_type_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        ELSIF capacity_change > 0 THEN
            -- Adding capacity back (EXPIRED, CANCELLED): decrease reserved, increase remaining
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity - capacity_change * item_record.quantity),
                remaining_capacity = remaining_capacity + capacity_change * item_record.quantity,
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                ticket_type_id = item_record.ticket_type_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        END IF;

        -- Handle CONVERTED status: also update sold_capacity
        IF (TG_OP = 'INSERT' AND NEW.status = 'CONVERTED') OR (TG_OP = 'UPDATE' AND NEW.status = 'CONVERTED' AND OLD.status != 'CONVERTED') THEN
            UPDATE schedule_capacity_record
            SET
                sold_capacity = sold_capacity + item_record.quantity,
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                ticket_type_id = item_record.ticket_type_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        ELSIF TG_OP = 'UPDATE' AND OLD.status = 'CONVERTED' AND NEW.status != 'CONVERTED' THEN
            UPDATE schedule_capacity_record
            SET
                sold_capacity = GREATEST(0, sold_capacity - item_record.quantity),
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                ticket_type_id = item_record.ticket_type_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the corrected trigger that fires on both INSERT and UPDATE operations
CREATE TRIGGER reservation_status_capacity_trigger
    AFTER INSERT OR UPDATE OF status ON reservation
    FOR EACH ROW
    EXECUTE FUNCTION update_schedule_capacity_on_reservation_status_change();
