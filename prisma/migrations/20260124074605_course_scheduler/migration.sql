-- CreateEnum
CREATE TYPE "schedule_type" AS ENUM ('COURSE', 'ROLE', 'PRIVATE_SESSION');

-- CreateTable
CREATE TABLE "business_unit_instructor_roles" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_unit_instructor_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_schedule" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "instructor_id" INTEGER NOT NULL,
    "course_time_slot_id" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "schedule_type" "schedule_type" NOT NULL,
    "course_id" INTEGER,
    "instructor_role_id" INTEGER,
    "customer_name" TEXT,
    "customer_email" TEXT,
    "customer_phone" TEXT,
    "price" DECIMAL(10,2),
    "is_paid" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_schedule_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "business_unit_instructor_roles" ADD CONSTRAINT "business_unit_instructor_roles_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_course_time_slot_id_fkey" FOREIGN KEY ("course_time_slot_id") REFERENCES "product_time_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_instructor_role_id_fkey" FOREIGN KEY ("instructor_role_id") REFERENCES "business_unit_instructor_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
