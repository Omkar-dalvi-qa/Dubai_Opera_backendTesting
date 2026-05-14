-- AlterTable
ALTER TABLE "schedule" ADD COLUMN     "name" TEXT;

-- AlterTable
ALTER TABLE "schedule_sale_channel" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "schedule_price_card" (
    "id" SERIAL NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_price_card_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "schedule_price_card" ADD CONSTRAINT "schedule_price_card_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_price_card" ADD CONSTRAINT "schedule_price_card_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
