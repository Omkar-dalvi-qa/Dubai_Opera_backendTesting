-- Enforce upgrade-only event seat swaps at the database layer (API, scripts, or direct SQL cannot bypass).
-- When swap_from_id is set, new unit_price must be >= the original line's unit_price (same or higher tier).

DROP TRIGGER IF EXISTS reservation_item_swap_upgrade_only_trigger ON reservation_item;

DROP FUNCTION IF EXISTS enforce_reservation_item_swap_upgrade_only();

CREATE OR REPLACE FUNCTION enforce_reservation_item_swap_upgrade_only()
RETURNS TRIGGER AS $$
DECLARE
  src_unit NUMERIC(10, 2);
BEGIN
  IF NEW.swap_from_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT ri.unit_price INTO src_unit
  FROM reservation_item ri
  WHERE ri.id = NEW.swap_from_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'swap_from_id % does not reference a reservation_item row', NEW.swap_from_id
      USING ERRCODE = '23503';
  END IF;

  IF ROUND(NEW.unit_price::numeric, 2) < ROUND(src_unit::numeric, 2) THEN
    RAISE EXCEPTION
      'Seat swap downgrade not allowed: new unit_price (%) must be >= original unit_price (%)',
      NEW.unit_price,
      src_unit
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservation_item_swap_upgrade_only_trigger
  BEFORE INSERT OR UPDATE OF unit_price, swap_from_id ON reservation_item
  FOR EACH ROW
  EXECUTE FUNCTION enforce_reservation_item_swap_upgrade_only();
