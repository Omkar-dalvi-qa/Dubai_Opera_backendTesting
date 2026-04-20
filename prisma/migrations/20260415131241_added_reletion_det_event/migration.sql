-- Prisma emitted DROP for a FK that does not exist on DBs created from `emaar_sso_auth_table` (user_id only).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'emaar_pass_auth'
      AND constraint_name = 'emaar_pass_auth_customer_id_fkey'
  ) THEN
    EXECUTE 'ALTER TABLE "emaar_pass_auth" DROP CONSTRAINT "emaar_pass_auth_customer_id_fkey"';
  END IF;
END $$;

ALTER TABLE "emaar_pass_auth" ADD COLUMN IF NOT EXISTS "customer_id" INTEGER;

-- CreateTable
CREATE TABLE "det_event" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "performance_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "web_sale_start_date" TIMESTAMP(3) NOT NULL,
    "web_sale_end_date" TIMESTAMP(3) NOT NULL,
    "show_code" TEXT NOT NULL,
    "venue_code" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "det_event_price_category" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "det_price_category_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "max_qty_per_transaction" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_price_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "det_event_section" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "det_section_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "det_price_category_id" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 0,
    "comps" INTEGER NOT NULL DEFAULT 0,
    "holds" INTEGER NOT NULL DEFAULT 0,
    "is_ga" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "det_event_price_type" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "det_price_type_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "admit_count" INTEGER NOT NULL DEFAULT 0,
    "concession_count" INTEGER NOT NULL DEFAULT 0,
    "comp" INTEGER NOT NULL DEFAULT 0,
    "hold" INTEGER NOT NULL DEFAULT 0,
    "offer_code" TEXT,
    "state" TEXT,
    "is_package" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_price_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "det_event_ticket_price" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "det_ticket_price_id" INTEGER NOT NULL,
    "price_tag" TEXT,
    "index_number" INTEGER NOT NULL DEFAULT 0,
    "sheet_id" INTEGER NOT NULL DEFAULT 0,
    "sheet_name" TEXT,
    "category_id" INTEGER NOT NULL,
    "category_code" INTEGER,
    "type_id" INTEGER NOT NULL,
    "type_code" TEXT,
    "fee_id" TEXT,
    "fee_code" TEXT,
    "face_value" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "price" DECIMAL(65,30) NOT NULL,
    "face_value_gst" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "gst" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "gst_rate" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_ticket_price_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey (idempotent for shadow DB replays)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'emaar_pass_auth'
      AND constraint_name = 'emaar_pass_auth_customer_id_fkey'
  ) THEN
    EXECUTE
      'ALTER TABLE "emaar_pass_auth" ADD CONSTRAINT "emaar_pass_auth_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
  END IF;
END $$;

-- AddForeignKey
ALTER TABLE "det_event_price_category" ADD CONSTRAINT "det_event_price_category_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "det_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_section" ADD CONSTRAINT "det_event_section_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "det_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_price_type" ADD CONSTRAINT "det_event_price_type_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "det_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_ticket_price" ADD CONSTRAINT "det_event_ticket_price_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "det_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
