-- CreateEnum
CREATE TYPE "ApkReleaseType" AS ENUM ('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('ANDROID', 'WINDOWS');

-- CreateTable
CREATE TABLE "app" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "platform" "Platform" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_version" (
    "id" SERIAL NOT NULL,
    "app_id" INTEGER NOT NULL,
    "version_name" TEXT NOT NULL,
    "version_code" INTEGER NOT NULL,
    "build_number" INTEGER,
    "min_sdk" INTEGER,
    "target_sdk" INTEGER,
    "file_url" TEXT NOT NULL,
    "file_size_mb" DOUBLE PRECISION NOT NULL,
    "checksum_sha256" TEXT NOT NULL,
    "release_type" "ApkReleaseType" NOT NULL,
    "release_notes" TEXT,
    "is_force_update" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_platform_is_deleted_key" ON "app"("platform", "is_deleted");

-- CreateIndex
CREATE INDEX "app_version_app_id_is_active_idx" ON "app_version"("app_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "app_version_app_id_version_code_key" ON "app_version"("app_id", "version_code");

-- AddForeignKey
ALTER TABLE "app_version" ADD CONSTRAINT "app_version_app_id_fkey" FOREIGN KEY ("app_id") REFERENCES "app"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
