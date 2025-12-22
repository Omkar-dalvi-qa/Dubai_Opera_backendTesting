-- CreateTable
CREATE TABLE "print_format_builder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "html_content" TEXT,
    "pdf_content" TEXT,
    "sdk_content" TEXT,
    "elements" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "print_format_builder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "print_format_builder_organization_id_idx" ON "print_format_builder"("organization_id");

-- CreateIndex
CREATE INDEX "print_format_builder_name_idx" ON "print_format_builder"("name");

-- AddForeignKey
ALTER TABLE "print_format_builder" ADD CONSTRAINT "print_format_builder_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
