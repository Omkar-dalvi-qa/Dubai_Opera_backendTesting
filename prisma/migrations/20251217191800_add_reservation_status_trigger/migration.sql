-- Add trigger on reservation table to handle status changes
-- This will update SOLD CAPACITY when status changes to CONVERTED
-- And handle capacity adjustments for EXPIRED status updates from cron jobs

-- Create function for reservation status changes
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_status_change()
RETURNS TRIGGER AS $$
DECLARE
    capacity_change INTEGER := 0;
    old_status_effect INTEGER := 0;
    new_status_effect INTEGER := 0;
    item_record RECORD;
BEGIN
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

    -- If there's no net change, exit early (but still handle CONVERTED sold_capacity)
    IF capacity_change = 0 AND NEW.status != 'CONVERTED' AND OLD.status != 'CONVERTED' THEN
        RETURN NEW;
    END IF;

    -- Update capacity for all reservation items of this reservation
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
            scr.is_deleted = false
        WHERE ri.reservation_id = NEW.id AND ri.is_deleted = false
    LOOP
        -- Update remaining_capacity and reserved_capacity based on capacity_change
        IF capacity_change < 0 THEN
            -- Reducing capacity: increase reserved, decrease remaining
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + ABS(capacity_change) * item_record.quantity,
                remaining_capacity = remaining_capacity - ABS(capacity_change) * item_record.quantity,
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        ELSIF capacity_change > 0 THEN
            -- Adding capacity back: decrease reserved, increase remaining
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity - capacity_change * item_record.quantity),
                remaining_capacity = remaining_capacity + capacity_change * item_record.quantity,
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        END IF;

        -- Handle CONVERTED status: update sold_capacity
        -- When status changes TO CONVERTED, add to sold_capacity
        IF NEW.status = 'CONVERTED' AND OLD.status != 'CONVERTED' THEN
            UPDATE schedule_capacity_record
            SET
                sold_capacity = sold_capacity + item_record.quantity,
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        -- When status changes FROM CONVERTED to something else, subtract from sold_capacity
        ELSIF OLD.status = 'CONVERTED' AND NEW.status != 'CONVERTED' THEN
            UPDATE schedule_capacity_record
            SET
                sold_capacity = GREATEST(0, sold_capacity - item_record.quantity),
                updated_at = NOW()
            WHERE
                schedule_id = item_record.schedule_id AND
                product_id = item_record.product_id AND
                ticket_class_id = item_record.ticket_class_id AND
                business_unit_id = item_record.business_unit_id AND
                organization_id = item_record.organization_id AND
                is_deleted = false;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger that fires on reservation status updates
CREATE TRIGGER reservation_status_update_trigger
    AFTER UPDATE OF status ON reservation
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_status_change();
