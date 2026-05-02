-- CreateTable
CREATE TABLE "screen_layout_capacity" (
    "id" SERIAL NOT NULL,
    "screen_layout_id" INTEGER NOT NULL,
    "ticket_class_id" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "screen_layout_capacity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "screen_layout_capacity_screen_layout_id_idx" ON "screen_layout_capacity"("screen_layout_id");

-- CreateIndex
CREATE INDEX "screen_layout_capacity_ticket_class_id_idx" ON "screen_layout_capacity"("ticket_class_id");

-- CreateIndex
CREATE UNIQUE INDEX "screen_layout_capacity_screen_layout_id_ticket_class_id_key" ON "screen_layout_capacity"("screen_layout_id", "ticket_class_id");

-- AddForeignKey
ALTER TABLE "screen_layout_capacity" ADD CONSTRAINT "screen_layout_capacity_screen_layout_id_fkey" FOREIGN KEY ("screen_layout_id") REFERENCES "screen_layout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen_layout_capacity" ADD CONSTRAINT "screen_layout_capacity_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
