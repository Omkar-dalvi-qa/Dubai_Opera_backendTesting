-- CreateTable
CREATE TABLE "instructor_rotation" (
    "course_id" INTEGER NOT NULL,
    "last_instructor_id" INTEGER NOT NULL,

    CONSTRAINT "instructor_rotation_pkey" PRIMARY KEY ("course_id")
);
