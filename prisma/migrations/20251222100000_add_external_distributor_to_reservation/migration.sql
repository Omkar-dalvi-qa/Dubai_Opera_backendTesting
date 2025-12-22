-- Create enum type for source
CREATE TYPE "SourceEnum" AS ENUM('direct','external');

-- Make user_id optional in reservation table
ALTER TABLE "reservation"
ALTER COLUMN "user_id" DROP NOT NULL;

-- Add source enum field with default direct
ALTER TABLE "reservation"
ADD COLUMN "source" "SourceEnum" NOT NULL DEFAULT 'direct';

-- Add external_distributor_id optional foreign key to distributor table
ALTER TABLE "reservation"
ADD COLUMN "external_distributor_id" TEXT NULL;

-- Add foreign key constraint for external_distributor_id
ALTER TABLE "reservation"
ADD CONSTRAINT "reservation_external_distributor_id_fkey"
FOREIGN KEY ("external_distributor_id")
REFERENCES "distributor"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

-- Create index for external_distributor_id for better query performance
CREATE INDEX IF NOT EXISTS "reservation_external_distributor_id_idx"
ON "reservation"("external_distributor_id");

