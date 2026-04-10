-- reservation_item.zone_id / gate_id: VARCHAR for frontend-provided strings.
-- If a prior migration created these columns as uuid, convert them to varchar(128).

DO $$
DECLARE
  zone_dt text;
  gate_dt text;
BEGIN
  SELECT data_type INTO zone_dt
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'reservation_item'
    AND column_name = 'zone_id';

  SELECT data_type INTO gate_dt
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'reservation_item'
    AND column_name = 'gate_id';

  IF zone_dt = 'uuid' THEN
    EXECUTE $ddl$
      ALTER TABLE "reservation_item"
      ALTER COLUMN "zone_id" TYPE varchar(128)
      USING (NULLIF(left(btrim("zone_id"::text), 128), ''))
    $ddl$;
  END IF;

  IF gate_dt = 'uuid' THEN
    EXECUTE $ddl$
      ALTER TABLE "reservation_item"
      ALTER COLUMN "gate_id" TYPE varchar(128)
      USING (NULLIF(left(btrim("gate_id"::text), 128), ''))
    $ddl$;
  END IF;
END $$;
