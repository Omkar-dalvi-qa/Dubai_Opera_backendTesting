-- Fix CANCELLED status behaviour for capacity

-- Replace reservation status trigger function with more robust logic
DROP TRIGGER IF EXISTS reservation_status_update_trigger ON reservation;
DROP FUNCTION IF EXISTS update_capacity_on_reservation_status_change();

CREATE OR REPLACE FUNCTION update_capacity_on_reservation_status_change()
RETURNS TRIGGER AS $$
DECLARE
    item RECORD;
BEGIN
    -- Only proceed if status actually changed
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    -- For each reservation_item of this reservation (even if soft-deleted)
    FOR item IN
        SELECT
            ri.quantity,
            ri.schedule_id,
            ri.product_id,
            ri.ticket_class_id
        FROM reservation_item ri
        WHERE ri.reservation_id = NEW.id
    LOOP
        -- Case 1: To CONVERTED => everything becomes SOLD
        IF NEW.status = 'CONVERTED' THEN
            -- Remove any reserved and add to sold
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

        -- Case 2: To CANCELLED or EXPIRED => release back to remaining
        ELSIF NEW.status IN ('CANCELLED', 'EXPIRED') THEN
            -- If coming from ACTIVE/ON_HOLD: reserved -> remaining
            IF OLD.status IN ('ACTIVE', 'ON_HOLD') THEN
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
            -- If coming from CONVERTED: sold -> remaining
            ELSIF OLD.status = 'CONVERTED' THEN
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

        -- Case 3: From CANCELLED/EXPIRED back to ACTIVE/ON_HOLD => remaining -> reserved
        ELSIF OLD.status IN ('CANCELLED', 'EXPIRED') AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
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

        -- Case 4: From CONVERTED back to ACTIVE/ON_HOLD => sold -> reserved
        ELSIF OLD.status = 'CONVERTED' AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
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
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservation_status_update_trigger
    AFTER UPDATE OF status ON reservation
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_status_change();