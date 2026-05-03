-- CreateIndex
CREATE INDEX "event_series_business_unit_id_is_deleted_created_at_idx" ON "event_series"("business_unit_id", "is_deleted", "created_at");
