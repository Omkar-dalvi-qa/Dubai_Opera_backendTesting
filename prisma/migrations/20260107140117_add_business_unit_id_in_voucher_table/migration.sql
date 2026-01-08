-- AlterTable
ALTER TABLE "voucher" ADD COLUMN     "business_unit_id" INTEGER;

-- CreateTable
CREATE TABLE "_business_unitTovoucher" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_business_unitTovoucher_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_business_unitTovoucher_B_index" ON "_business_unitTovoucher"("B");

-- AddForeignKey
ALTER TABLE "_business_unitTovoucher" ADD CONSTRAINT "_business_unitTovoucher_A_fkey" FOREIGN KEY ("A") REFERENCES "business_unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_business_unitTovoucher" ADD CONSTRAINT "_business_unitTovoucher_B_fkey" FOREIGN KEY ("B") REFERENCES "voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
