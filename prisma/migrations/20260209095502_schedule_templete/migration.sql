-- CreateTable
CREATE TABLE "schedule_template" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "instructor_id" INTEGER,
    "instructor_role_id" INTEGER,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "used_dates" INTEGER[],
    "schedule_type" "schedule_type" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_template_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "schedule_template" ADD CONSTRAINT "schedule_template_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_template" ADD CONSTRAINT "schedule_template_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_template" ADD CONSTRAINT "schedule_template_instructor_role_id_fkey" FOREIGN KEY ("instructor_role_id") REFERENCES "business_unit_instructor_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
