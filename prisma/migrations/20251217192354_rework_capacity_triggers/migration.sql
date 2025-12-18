-- Rework capacity triggers to get correct reserved/sold behaviour

-- 1) Clean up old triggers & functions
DROP TRIGGER IF EXISTS reservation_status_capacity_trigger ON reservation;
DROP TRIGGER IF EXISTS reservation_status_update_trigger ON reservation;
DROP TRIGGER IF EXISTS reservation_item_capacity_trigger ON reservation_item;

DROP FUNCTION IF EXISTS update_schedule_capacity_on_reservation_status_change();
DROP FUNCTION IF EXISTS update_capacity_on_reservation_status_change();
DROP FUNCTION IF EXISTS update_schedule_capacity_on_reservation_item_change();

-- 2) Trigger on reservation_item: manages reserved/remaining capacity when items change
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_item_change()
RETURNS TRIGGER AS $$
DECLARE
    reservation_status reservation_status;
    qty_old INTEGER := COALESCE(OLD.quantity, 0);
    qty_new INTEGER := COALESCE(NEW.quantity, 0);
    qty_delta INTEGER := 0;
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

    -- Update capacity at class level (no ticket_type_id condition)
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
            reserved_capacity = GREATEST(0, reserved_capacity + qty_delta), -- qty_delta < 0
            remaining_capacity = remaining_capacity - qty_delta,
            updated_at = NOW()
        WHERE
            schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
            product_id = COALESCE(NEW.product_id, OLD.product_id) AND
            ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
            is_deleted = false;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservation_item_capacity_trigger
    AFTER INSERT OR UPDATE OR DELETE ON reservation_item
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_item_change();


-- 3) Trigger on reservation: handles status transitions (reserved/sold/remaining)
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_status_change()
RETURNS TRIGGER AS $$
DECLARE
    item RECORD;
BEGIN
    -- Only proceed if status actually changed
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    -- For each active reservation_item of this reservation
    FOR item IN
        SELECT
            ri.quantity,
            ri.schedule_id,
            ri.product_id,
            ri.ticket_class_id
        FROM reservation_item ri
        WHERE ri.reservation_id = NEW.id AND ri.is_deleted = false
    LOOP
        -- ACTIVE / ON_HOLD -> CONVERTED : reserved -> sold
        IF OLD.status IN ('ACTIVE', 'ON_HOLD') AND NEW.status = 'CONVERTED' THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity - item.quantity),
                sold_capacity     = sold_capacity + item.quantity,
                updated_at        = NOW()
            WHERE
                schedule_id    = item.schedule_id AND
                product_id     = item.product_id AND
                ticket_class_id = item.ticket_class_id AND
                is_deleted     = false;

        -- CONVERTED -> ACTIVE / ON_HOLD : sold -> reserved
        ELSIF OLD.status = 'CONVERTED' AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + item.quantity,
                sold_capacity     = GREATEST(0, sold_capacity - item.quantity),
                updated_at        = NOW()
            WHERE
                schedule_id    = item.schedule_id AND
                product_id     = item.product_id AND
                ticket_class_id = item.ticket_class_id AND
                is_deleted     = false;

        -- ACTIVE / ON_HOLD -> EXPIRED / CANCELLED : reserved -> remaining
        ELSIF OLD.status IN ('ACTIVE', 'ON_HOLD') AND NEW.status IN ('EXPIRED', 'CANCELLED') THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity   = GREATEST(0, reserved_capacity - item.quantity),
                remaining_capacity  = remaining_capacity + item.quantity,
                updated_at          = NOW()
            WHERE
                schedule_id    = item.schedule_id AND
                product_id     = item.product_id AND
                ticket_class_id = item.ticket_class_id AND
                is_deleted     = false;

        -- EXPIRED / CANCELLED -> ACTIVE / ON_HOLD : remaining -> reserved
        ELSIF OLD.status IN ('EXPIRED', 'CANCELLED') AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity   = reserved_capacity + item.quantity,
                remaining_capacity  = remaining_capacity - item.quantity,
                updated_at          = NOW()
            WHERE
                schedule_id    = item.schedule_id AND
                product_id     = item.product_id AND
                ticket_class_id = item.ticket_class_id AND
                is_deleted     = false;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservation_status_update_trigger
    AFTER UPDATE OF status ON reservation
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_status_change();