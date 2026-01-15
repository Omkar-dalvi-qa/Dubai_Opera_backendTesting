-- CreateEnum
CREATE TYPE "skill_level" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL');

-- CreateEnum
CREATE TYPE "format" AS ENUM ('ONLINE', 'IN_PERSON');

-- AlterEnum
ALTER TYPE "product_type" ADD VALUE 'COURSE';

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "accessibility_notes" TEXT,
ADD COLUMN     "duration_minutes" INTEGER,
ADD COLUMN     "end_date" TIMESTAMP(3),
ADD COLUMN     "format" "format",
ADD COLUMN     "instructor_notes" TEXT,
ADD COLUMN     "is_featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_virtual" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "learning_objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "materials_included" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "materials_required" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "max_age" INTEGER,
ADD COLUMN     "max_capacity" INTEGER,
ADD COLUMN     "meeting_link" TEXT,
ADD COLUMN     "meeting_platform" TEXT,
ADD COLUMN     "min_age" INTEGER,
ADD COLUMN     "participant_notes" TEXT,
ADD COLUMN     "prerequisites" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "registration_end" TIMESTAMP(3),
ADD COLUMN     "registration_start" TIMESTAMP(3),
ADD COLUMN     "skill_level" "skill_level",
ADD COLUMN     "start_date" TIMESTAMP(3),
ADD COLUMN     "thumbnail_url" TEXT,
ADD COLUMN     "total_days" INTEGER;

-- CreateTable
CREATE TABLE "course_module" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "content" TEXT,
    "module_number" INTEGER NOT NULL,
    "duration_minutes" INTEGER,
    "learning_objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "resources" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_module_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "course_module" ADD CONSTRAINT "course_module_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
