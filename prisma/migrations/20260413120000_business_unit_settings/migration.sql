-- CreateEnum
CREATE TYPE "BusinessUnitSettingKey" AS ENUM (
  'SEAT_LAYOUT_SOCKET',
  'EMAIL_SMTP',
  'NOTIFICATIONS',
  'INTEGRATION_WEBHOOK',
  'PRINTING_DEFAULTS',
  'REPORTING_EXPORT'
);

-- CreateTable
CREATE TABLE "business_unit_setting" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "setting_key" "BusinessUnitSettingKey" NOT NULL,
    "setting_metadata" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_unit_setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "business_unit_setting_business_unit_id_setting_key_key" ON "business_unit_setting"("business_unit_id", "setting_key");

-- CreateIndex
CREATE INDEX "business_unit_setting_business_unit_id_idx" ON "business_unit_setting"("business_unit_id");

-- AddForeignKey
ALTER TABLE "business_unit_setting" ADD CONSTRAINT "business_unit_setting_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
