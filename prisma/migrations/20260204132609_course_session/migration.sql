-- CreateTable
CREATE TABLE "course_session" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "time_slot_id" INTEGER,
    "attribute_id" INTEGER,
    "instructor_id" INTEGER,
    "session_dates" TIMESTAMP(3)[],
    "days_of_week" TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_session_product_id_idx" ON "course_session"("product_id");

-- CreateIndex
CREATE INDEX "course_session_time_slot_id_idx" ON "course_session"("time_slot_id");

-- CreateIndex
CREATE INDEX "course_session_instructor_id_idx" ON "course_session"("instructor_id");

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
