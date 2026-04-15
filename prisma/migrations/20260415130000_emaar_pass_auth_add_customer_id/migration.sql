-- Add customer linkage to emaar_pass_auth
ALTER TABLE "emaar_pass_auth" ADD COLUMN "customer_id" INTEGER;

-- Indexes / uniqueness
CREATE INDEX "emaar_pass_auth_customer_id_idx" ON "emaar_pass_auth"("customer_id");
CREATE UNIQUE INDEX "emaar_pass_auth_customer_id_key" ON "emaar_pass_auth"("customer_id");

-- Foreign key
ALTER TABLE "emaar_pass_auth"
ADD CONSTRAINT "emaar_pass_auth_customer_id_fkey"
FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

