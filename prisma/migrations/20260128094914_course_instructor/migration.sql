-- CreateTable
CREATE TABLE "course_instructor" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "instructor_id" INTEGER NOT NULL,
    "product_time_slot_id" INTEGER NOT NULL,
    "time_slot_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_instructor_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "course_instructor" ADD CONSTRAINT "course_instructor_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_instructor" ADD CONSTRAINT "course_instructor_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_instructor" ADD CONSTRAINT "course_instructor_product_time_slot_id_fkey" FOREIGN KEY ("product_time_slot_id") REFERENCES "product_time_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_instructor" ADD CONSTRAINT "course_instructor_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
