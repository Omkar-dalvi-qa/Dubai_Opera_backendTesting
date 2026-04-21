/*
  Warnings:

  - You are about to drop the column `det_status` on the `transaction_master` table. All the data in the column will be lost.
  - You are about to drop the `fnd_category_content` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_combo_mapping` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_customization` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_customization_mapping` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_customization_transaction` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_dynamic_pricing` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_food_category` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_goods_return` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_invoice` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_invoice_item` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_item` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_item_content` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_item_cost_price` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_item_wastage_log` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_modifier_alternate_item_mapping` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_modifier_category` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_modifier_mapping` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_physical_stock` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_price` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_price_addition_setting` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_purchase_order` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_purchase_order_history` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_purchase_order_item` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_rate_card` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_rate_card_split` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_raw_material` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_raw_material_category` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_raw_material_vendor` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_recipe` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_recipe_item` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_reservation` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_station` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_stock` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_stock_deduction_log` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_stock_in` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_stock_log` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_store_management` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_sub_transaction` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_transaction` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_transaction_split` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_transfer_stock_log` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_unit_conversion` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_unit_of_measurement` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_vendor` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_vendor_rate` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_vip` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_wastage` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fnd_wastage_stock` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "fnd_category_content" DROP CONSTRAINT "fnd_category_content_food_category_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_combo_mapping" DROP CONSTRAINT "fnd_combo_mapping_child_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_combo_mapping" DROP CONSTRAINT "fnd_combo_mapping_parent_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_customization_mapping" DROP CONSTRAINT "fnd_customization_mapping_customization_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_customization_mapping" DROP CONSTRAINT "fnd_customization_mapping_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_customization_transaction" DROP CONSTRAINT "fnd_customization_transaction_customization_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_customization_transaction" DROP CONSTRAINT "fnd_customization_transaction_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_food_category" DROP CONSTRAINT "fnd_food_category_parent_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_invoice" DROP CONSTRAINT "fnd_invoice_vendor_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_invoice_item" DROP CONSTRAINT "fnd_invoice_item_invoice_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_item" DROP CONSTRAINT "fnd_item_food_category_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_item" DROP CONSTRAINT "fnd_item_recipe_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_item_content" DROP CONSTRAINT "fnd_item_content_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_item_cost_price" DROP CONSTRAINT "fnd_item_cost_price_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_item_wastage_log" DROP CONSTRAINT "fnd_item_wastage_log_wastage_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_modifier_alternate_item_mapping" DROP CONSTRAINT "fnd_modifier_alternate_item_mapping_alt_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_modifier_alternate_item_mapping" DROP CONSTRAINT "fnd_modifier_alternate_item_mapping_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_modifier_mapping" DROP CONSTRAINT "fnd_modifier_mapping_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_modifier_mapping" DROP CONSTRAINT "fnd_modifier_mapping_modifier_category_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_price" DROP CONSTRAINT "fnd_price_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_price" DROP CONSTRAINT "fnd_price_rate_card_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_price_addition_setting" DROP CONSTRAINT "fnd_price_addition_setting_price_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_purchase_order" DROP CONSTRAINT "fnd_purchase_order_vendor_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_purchase_order_history" DROP CONSTRAINT "fnd_purchase_order_history_purchase_order_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_purchase_order_item" DROP CONSTRAINT "fnd_purchase_order_item_purchase_order_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_purchase_order_item" DROP CONSTRAINT "fnd_purchase_order_item_raw_material_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_purchase_order_item" DROP CONSTRAINT "fnd_purchase_order_item_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_purchase_order_item" DROP CONSTRAINT "fnd_purchase_order_item_vendor_rate_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_rate_card_split" DROP CONSTRAINT "fnd_rate_card_split_rate_card_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_raw_material" DROP CONSTRAINT "fnd_raw_material_category_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_raw_material" DROP CONSTRAINT "fnd_raw_material_default_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_raw_material_vendor" DROP CONSTRAINT "fnd_raw_material_vendor_raw_material_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_raw_material_vendor" DROP CONSTRAINT "fnd_raw_material_vendor_vendor_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_recipe_item" DROP CONSTRAINT "fnd_recipe_item_raw_material_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_recipe_item" DROP CONSTRAINT "fnd_recipe_item_recipe_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_recipe_item" DROP CONSTRAINT "fnd_recipe_item_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_reservation" DROP CONSTRAINT "fnd_reservation_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock" DROP CONSTRAINT "fnd_stock_raw_material_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock" DROP CONSTRAINT "fnd_stock_store_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock" DROP CONSTRAINT "fnd_stock_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock_deduction_log" DROP CONSTRAINT "fnd_stock_deduction_log_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock_in" DROP CONSTRAINT "fnd_stock_in_purchase_order_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock_in" DROP CONSTRAINT "fnd_stock_in_raw_material_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_stock_in" DROP CONSTRAINT "fnd_stock_in_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_sub_transaction" DROP CONSTRAINT "fnd_sub_transaction_item_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_sub_transaction" DROP CONSTRAINT "fnd_sub_transaction_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_transaction_split" DROP CONSTRAINT "fnd_transaction_split_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_unit_conversion" DROP CONSTRAINT "fnd_unit_conversion_from_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_unit_conversion" DROP CONSTRAINT "fnd_unit_conversion_to_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_vendor_rate" DROP CONSTRAINT "fnd_vendor_rate_raw_material_vendor_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_vendor_rate" DROP CONSTRAINT "fnd_vendor_rate_uom_id_fkey";

-- DropForeignKey
ALTER TABLE "fnd_wastage_stock" DROP CONSTRAINT "fnd_wastage_stock_wastage_id_fkey";

-- AlterTable
ALTER TABLE "booking_record" ADD COLUMN     "det_status" TEXT;

-- AlterTable
ALTER TABLE "customer" ADD COLUMN     "det_customer_id" INTEGER;

-- AlterTable
ALTER TABLE "transaction_master" DROP COLUMN "det_status";

-- DropTable
DROP TABLE "fnd_category_content";

-- DropTable
DROP TABLE "fnd_combo_mapping";

-- DropTable
DROP TABLE "fnd_customization";

-- DropTable
DROP TABLE "fnd_customization_mapping";

-- DropTable
DROP TABLE "fnd_customization_transaction";

-- DropTable
DROP TABLE "fnd_dynamic_pricing";

-- DropTable
DROP TABLE "fnd_food_category";

-- DropTable
DROP TABLE "fnd_goods_return";

-- DropTable
DROP TABLE "fnd_invoice";

-- DropTable
DROP TABLE "fnd_invoice_item";

-- DropTable
DROP TABLE "fnd_item";

-- DropTable
DROP TABLE "fnd_item_content";

-- DropTable
DROP TABLE "fnd_item_cost_price";

-- DropTable
DROP TABLE "fnd_item_wastage_log";

-- DropTable
DROP TABLE "fnd_modifier_alternate_item_mapping";

-- DropTable
DROP TABLE "fnd_modifier_category";

-- DropTable
DROP TABLE "fnd_modifier_mapping";

-- DropTable
DROP TABLE "fnd_physical_stock";

-- DropTable
DROP TABLE "fnd_price";

-- DropTable
DROP TABLE "fnd_price_addition_setting";

-- DropTable
DROP TABLE "fnd_purchase_order";

-- DropTable
DROP TABLE "fnd_purchase_order_history";

-- DropTable
DROP TABLE "fnd_purchase_order_item";

-- DropTable
DROP TABLE "fnd_rate_card";

-- DropTable
DROP TABLE "fnd_rate_card_split";

-- DropTable
DROP TABLE "fnd_raw_material";

-- DropTable
DROP TABLE "fnd_raw_material_category";

-- DropTable
DROP TABLE "fnd_raw_material_vendor";

-- DropTable
DROP TABLE "fnd_recipe";

-- DropTable
DROP TABLE "fnd_recipe_item";

-- DropTable
DROP TABLE "fnd_reservation";

-- DropTable
DROP TABLE "fnd_station";

-- DropTable
DROP TABLE "fnd_stock";

-- DropTable
DROP TABLE "fnd_stock_deduction_log";

-- DropTable
DROP TABLE "fnd_stock_in";

-- DropTable
DROP TABLE "fnd_stock_log";

-- DropTable
DROP TABLE "fnd_store_management";

-- DropTable
DROP TABLE "fnd_sub_transaction";

-- DropTable
DROP TABLE "fnd_transaction";

-- DropTable
DROP TABLE "fnd_transaction_split";

-- DropTable
DROP TABLE "fnd_transfer_stock_log";

-- DropTable
DROP TABLE "fnd_unit_conversion";

-- DropTable
DROP TABLE "fnd_unit_of_measurement";

-- DropTable
DROP TABLE "fnd_vendor";

-- DropTable
DROP TABLE "fnd_vendor_rate";

-- DropTable
DROP TABLE "fnd_vip";

-- DropTable
DROP TABLE "fnd_wastage";

-- DropTable
DROP TABLE "fnd_wastage_stock";

-- CreateTable
CREATE TABLE "fnb_food_category" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "parent_id" INTEGER,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_food_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_category_content" (
    "id" SERIAL NOT NULL,
    "food_category_id" INTEGER NOT NULL,
    "locale" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_category_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_station" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_station_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_vip" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "rules_json" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_vip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_item" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "food_category_id" INTEGER,
    "recipe_id" INTEGER,
    "item_code" TEXT NOT NULL,
    "item_name" TEXT NOT NULL,
    "description" TEXT,
    "item_is_veg" BOOLEAN NOT NULL DEFAULT true,
    "includes_egg" BOOLEAN NOT NULL DEFAULT false,
    "is_combo" BOOLEAN NOT NULL DEFAULT false,
    "has_modifiers" BOOLEAN NOT NULL DEFAULT false,
    "is_sellable" BOOLEAN NOT NULL DEFAULT true,
    "image_url" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_item_content" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "locale" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_item_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_customization" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "extra_price" DECIMAL(12,4),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_customization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_customization_mapping" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "customization_id" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_customization_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_combo_mapping" (
    "id" SERIAL NOT NULL,
    "parent_item_id" INTEGER NOT NULL,
    "child_item_id" INTEGER NOT NULL,
    "quantity" DECIMAL(12,4) NOT NULL DEFAULT 1,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_combo_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_unit_of_measurement" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_unit_of_measurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_unit_conversion" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "from_uom_id" INTEGER NOT NULL,
    "to_uom_id" INTEGER NOT NULL,
    "factor" DECIMAL(18,8) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_unit_conversion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_raw_material_category" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_raw_material_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_raw_material" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "category_id" INTEGER,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_rte" BOOLEAN NOT NULL DEFAULT false,
    "is_perishable" BOOLEAN NOT NULL DEFAULT false,
    "stock_alert_qty" DECIMAL(12,4),
    "alert_uom_id" INTEGER,
    "default_uom_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_raw_material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_vendor" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "tax_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_raw_material_vendor" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "raw_material_id" INTEGER NOT NULL,
    "vendor_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_raw_material_vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_vendor_rate" (
    "id" SERIAL NOT NULL,
    "raw_material_vendor_id" INTEGER NOT NULL,
    "uom_id" INTEGER NOT NULL,
    "rate" DECIMAL(12,4) NOT NULL,
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_vendor_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_recipe" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_combo" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_recipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_recipe_item" (
    "id" SERIAL NOT NULL,
    "recipe_id" INTEGER NOT NULL,
    "raw_material_id" INTEGER NOT NULL,
    "uom_id" INTEGER NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "is_countable" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_recipe_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_modifier_category" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_modifier_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_modifier_mapping" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "modifier_category_id" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_modifier_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_modifier_alternate_item_mapping" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "alt_item_id" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_modifier_alternate_item_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_item_cost_price" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "item_id" INTEGER NOT NULL,
    "cost_price" DECIMAL(12,4) NOT NULL,
    "currency_code" TEXT,
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_item_cost_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_rate_card" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_rate_card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_rate_card_split" (
    "id" SERIAL NOT NULL,
    "rate_card_id" INTEGER NOT NULL,
    "label" TEXT,
    "split_percent" DECIMAL(7,4),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_rate_card_split_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_price" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "rate_card_id" INTEGER,
    "item_id" INTEGER NOT NULL,
    "base_price" DECIMAL(12,4) NOT NULL,
    "tax_inclusive" BOOLEAN NOT NULL DEFAULT false,
    "currency_code" TEXT,
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_price_addition_setting" (
    "id" SERIAL NOT NULL,
    "price_id" INTEGER NOT NULL,
    "charge_code" TEXT,
    "label" TEXT,
    "amount" DECIMAL(12,4) NOT NULL,
    "is_percent" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_price_addition_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_dynamic_pricing" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "item_id" INTEGER,
    "rule_name" TEXT NOT NULL,
    "rule_json" JSONB NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_dynamic_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_purchase_order" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "vendor_id" INTEGER NOT NULL,
    "po_number" TEXT,
    "po_date" TIMESTAMP(3) NOT NULL,
    "total_amount" DECIMAL(14,4) NOT NULL,
    "currency_code" TEXT,
    "status" TEXT,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_purchase_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_purchase_order_item" (
    "id" SERIAL NOT NULL,
    "purchase_order_id" INTEGER NOT NULL,
    "raw_material_id" INTEGER NOT NULL,
    "uom_id" INTEGER NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "unit_price" DECIMAL(12,4) NOT NULL,
    "line_total" DECIMAL(14,4) NOT NULL,
    "vendor_rate_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_purchase_order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_purchase_order_history" (
    "id" SERIAL NOT NULL,
    "purchase_order_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "payload" JSONB,
    "created_by_user_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_purchase_order_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_invoice" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "vendor_id" INTEGER,
    "invoice_number" TEXT,
    "invoice_date" TIMESTAMP(3),
    "total_amount" DECIMAL(14,4) NOT NULL,
    "currency_code" TEXT,
    "status" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_invoice_item" (
    "id" SERIAL NOT NULL,
    "invoice_id" INTEGER NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL(18,6) NOT NULL,
    "unit_price" DECIMAL(12,4) NOT NULL,
    "line_total" DECIMAL(14,4) NOT NULL,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_invoice_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_stock_in" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "purchase_order_id" INTEGER,
    "raw_material_id" INTEGER NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "uom_id" INTEGER NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grn_reference" TEXT,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_stock_in_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_store_management" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_store_management_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_stock" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "store_id" INTEGER NOT NULL,
    "raw_material_id" INTEGER NOT NULL,
    "uom_id" INTEGER NOT NULL,
    "quantity_on_hand" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "reserved_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_transfer_stock_log" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "from_store_id" INTEGER,
    "to_store_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "status" TEXT,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_transfer_stock_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_physical_stock" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "store_id" INTEGER,
    "snapshot_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payload" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_physical_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_stock_log" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "store_id" INTEGER,
    "raw_material_id" INTEGER,
    "delta_qty" DECIMAL(18,6) NOT NULL,
    "reason" TEXT,
    "ref_type" TEXT,
    "ref_id" INTEGER,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_stock_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_stock_deduction_log" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "transaction_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_stock_deduction_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_transaction" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "order_code" TEXT,
    "status" TEXT,
    "total_amount" DECIMAL(14,4) NOT NULL,
    "currency_code" TEXT,
    "payment_mode_id" INTEGER,
    "reservation_id" INTEGER,
    "voucher_code" TEXT,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_sub_transaction" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "item_id" INTEGER NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "unit_price" DECIMAL(12,4) NOT NULL,
    "line_total" DECIMAL(14,4) NOT NULL,
    "tax_amount" DECIMAL(12,4),
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_sub_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_transaction_split" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "amount" DECIMAL(14,4) NOT NULL,
    "payment_mode_id" INTEGER,
    "reference" TEXT,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_transaction_split_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_reservation" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "transaction_id" INTEGER,
    "expires_at" TIMESTAMP(3),
    "status" TEXT,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_customization_transaction" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "customization_id" INTEGER NOT NULL,
    "extra_amount" DECIMAL(12,4),
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_customization_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_wastage" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "reason" TEXT,
    "wastage_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_wastage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_item_wastage_log" (
    "id" SERIAL NOT NULL,
    "wastage_id" INTEGER NOT NULL,
    "item_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "uom_id" INTEGER,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_item_wastage_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_wastage_stock" (
    "id" SERIAL NOT NULL,
    "wastage_id" INTEGER NOT NULL,
    "store_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnb_wastage_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnb_goods_return" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "reference" TEXT,
    "status" TEXT,
    "total_amount" DECIMAL(14,4),
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnb_goods_return_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fnb_food_category_organization_id_idx" ON "fnb_food_category"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_food_category_parent_id_idx" ON "fnb_food_category"("parent_id");

-- CreateIndex
CREATE INDEX "fnb_category_content_food_category_id_idx" ON "fnb_category_content"("food_category_id");

-- CreateIndex
CREATE INDEX "fnb_station_business_unit_id_idx" ON "fnb_station"("business_unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_station_organization_id_code_key" ON "fnb_station"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnb_vip_organization_id_idx" ON "fnb_vip"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_item_food_category_id_idx" ON "fnb_item"("food_category_id");

-- CreateIndex
CREATE INDEX "fnb_item_recipe_id_idx" ON "fnb_item"("recipe_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_item_organization_id_item_code_key" ON "fnb_item"("organization_id", "item_code");

-- CreateIndex
CREATE INDEX "fnb_item_content_item_id_idx" ON "fnb_item_content"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_customization_organization_id_code_key" ON "fnb_customization"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnb_customization_mapping_item_id_idx" ON "fnb_customization_mapping"("item_id");

-- CreateIndex
CREATE INDEX "fnb_customization_mapping_customization_id_idx" ON "fnb_customization_mapping"("customization_id");

-- CreateIndex
CREATE INDEX "fnb_combo_mapping_parent_item_id_idx" ON "fnb_combo_mapping"("parent_item_id");

-- CreateIndex
CREATE INDEX "fnb_combo_mapping_child_item_id_idx" ON "fnb_combo_mapping"("child_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_unit_of_measurement_organization_id_code_key" ON "fnb_unit_of_measurement"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnb_unit_conversion_from_uom_id_to_uom_id_idx" ON "fnb_unit_conversion"("from_uom_id", "to_uom_id");

-- CreateIndex
CREATE INDEX "fnb_raw_material_category_organization_id_idx" ON "fnb_raw_material_category"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_raw_material_category_id_idx" ON "fnb_raw_material"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_raw_material_organization_id_code_key" ON "fnb_raw_material"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnb_vendor_organization_id_idx" ON "fnb_vendor"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_raw_material_vendor_raw_material_id_vendor_id_idx" ON "fnb_raw_material_vendor"("raw_material_id", "vendor_id");

-- CreateIndex
CREATE INDEX "fnb_vendor_rate_raw_material_vendor_id_idx" ON "fnb_vendor_rate"("raw_material_vendor_id");

-- CreateIndex
CREATE INDEX "fnb_recipe_item_recipe_id_idx" ON "fnb_recipe_item"("recipe_id");

-- CreateIndex
CREATE INDEX "fnb_recipe_item_raw_material_id_idx" ON "fnb_recipe_item"("raw_material_id");

-- CreateIndex
CREATE INDEX "fnb_modifier_category_organization_id_idx" ON "fnb_modifier_category"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_modifier_mapping_item_id_idx" ON "fnb_modifier_mapping"("item_id");

-- CreateIndex
CREATE INDEX "fnb_modifier_mapping_modifier_category_id_idx" ON "fnb_modifier_mapping"("modifier_category_id");

-- CreateIndex
CREATE INDEX "fnb_modifier_alternate_item_mapping_item_id_idx" ON "fnb_modifier_alternate_item_mapping"("item_id");

-- CreateIndex
CREATE INDEX "fnb_modifier_alternate_item_mapping_alt_item_id_idx" ON "fnb_modifier_alternate_item_mapping"("alt_item_id");

-- CreateIndex
CREATE INDEX "fnb_item_cost_price_item_id_idx" ON "fnb_item_cost_price"("item_id");

-- CreateIndex
CREATE INDEX "fnb_item_cost_price_organization_id_business_unit_id_idx" ON "fnb_item_cost_price"("organization_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "fnb_rate_card_organization_id_idx" ON "fnb_rate_card"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_rate_card_split_rate_card_id_idx" ON "fnb_rate_card_split"("rate_card_id");

-- CreateIndex
CREATE INDEX "fnb_price_item_id_idx" ON "fnb_price"("item_id");

-- CreateIndex
CREATE INDEX "fnb_price_rate_card_id_idx" ON "fnb_price"("rate_card_id");

-- CreateIndex
CREATE INDEX "fnb_price_addition_setting_price_id_idx" ON "fnb_price_addition_setting"("price_id");

-- CreateIndex
CREATE INDEX "fnb_dynamic_pricing_organization_id_idx" ON "fnb_dynamic_pricing"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_dynamic_pricing_item_id_idx" ON "fnb_dynamic_pricing"("item_id");

-- CreateIndex
CREATE INDEX "fnb_purchase_order_vendor_id_idx" ON "fnb_purchase_order"("vendor_id");

-- CreateIndex
CREATE INDEX "fnb_purchase_order_organization_id_business_unit_id_idx" ON "fnb_purchase_order"("organization_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "fnb_purchase_order_item_purchase_order_id_idx" ON "fnb_purchase_order_item"("purchase_order_id");

-- CreateIndex
CREATE INDEX "fnb_purchase_order_item_raw_material_id_idx" ON "fnb_purchase_order_item"("raw_material_id");

-- CreateIndex
CREATE INDEX "fnb_purchase_order_history_purchase_order_id_idx" ON "fnb_purchase_order_history"("purchase_order_id");

-- CreateIndex
CREATE INDEX "fnb_invoice_vendor_id_idx" ON "fnb_invoice"("vendor_id");

-- CreateIndex
CREATE INDEX "fnb_invoice_item_invoice_id_idx" ON "fnb_invoice_item"("invoice_id");

-- CreateIndex
CREATE INDEX "fnb_stock_in_raw_material_id_idx" ON "fnb_stock_in"("raw_material_id");

-- CreateIndex
CREATE INDEX "fnb_stock_in_purchase_order_id_idx" ON "fnb_stock_in"("purchase_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_store_management_organization_id_business_unit_id_code_key" ON "fnb_store_management"("organization_id", "business_unit_id", "code");

-- CreateIndex
CREATE INDEX "fnb_stock_raw_material_id_idx" ON "fnb_stock"("raw_material_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnb_stock_store_id_raw_material_id_key" ON "fnb_stock"("store_id", "raw_material_id");

-- CreateIndex
CREATE INDEX "fnb_transfer_stock_log_organization_id_idx" ON "fnb_transfer_stock_log"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_physical_stock_organization_id_idx" ON "fnb_physical_stock"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_stock_log_organization_id_idx" ON "fnb_stock_log"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_stock_deduction_log_transaction_id_idx" ON "fnb_stock_deduction_log"("transaction_id");

-- CreateIndex
CREATE INDEX "fnb_transaction_organization_id_order_code_idx" ON "fnb_transaction"("organization_id", "order_code");

-- CreateIndex
CREATE INDEX "fnb_sub_transaction_transaction_id_idx" ON "fnb_sub_transaction"("transaction_id");

-- CreateIndex
CREATE INDEX "fnb_sub_transaction_item_id_idx" ON "fnb_sub_transaction"("item_id");

-- CreateIndex
CREATE INDEX "fnb_transaction_split_transaction_id_idx" ON "fnb_transaction_split"("transaction_id");

-- CreateIndex
CREATE INDEX "fnb_reservation_organization_id_idx" ON "fnb_reservation"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_customization_transaction_transaction_id_idx" ON "fnb_customization_transaction"("transaction_id");

-- CreateIndex
CREATE INDEX "fnb_wastage_organization_id_idx" ON "fnb_wastage"("organization_id");

-- CreateIndex
CREATE INDEX "fnb_item_wastage_log_wastage_id_idx" ON "fnb_item_wastage_log"("wastage_id");

-- CreateIndex
CREATE INDEX "fnb_wastage_stock_wastage_id_idx" ON "fnb_wastage_stock"("wastage_id");

-- CreateIndex
CREATE INDEX "fnb_goods_return_organization_id_idx" ON "fnb_goods_return"("organization_id");

-- AddForeignKey
ALTER TABLE "fnb_food_category" ADD CONSTRAINT "fnb_food_category_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "fnb_food_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_category_content" ADD CONSTRAINT "fnb_category_content_food_category_id_fkey" FOREIGN KEY ("food_category_id") REFERENCES "fnb_food_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_item" ADD CONSTRAINT "fnb_item_food_category_id_fkey" FOREIGN KEY ("food_category_id") REFERENCES "fnb_food_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_item" ADD CONSTRAINT "fnb_item_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "fnb_recipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_item_content" ADD CONSTRAINT "fnb_item_content_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_customization_mapping" ADD CONSTRAINT "fnb_customization_mapping_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_customization_mapping" ADD CONSTRAINT "fnb_customization_mapping_customization_id_fkey" FOREIGN KEY ("customization_id") REFERENCES "fnb_customization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_combo_mapping" ADD CONSTRAINT "fnb_combo_mapping_parent_item_id_fkey" FOREIGN KEY ("parent_item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_combo_mapping" ADD CONSTRAINT "fnb_combo_mapping_child_item_id_fkey" FOREIGN KEY ("child_item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_unit_conversion" ADD CONSTRAINT "fnb_unit_conversion_from_uom_id_fkey" FOREIGN KEY ("from_uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_unit_conversion" ADD CONSTRAINT "fnb_unit_conversion_to_uom_id_fkey" FOREIGN KEY ("to_uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_raw_material" ADD CONSTRAINT "fnb_raw_material_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "fnb_raw_material_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_raw_material" ADD CONSTRAINT "fnb_raw_material_default_uom_id_fkey" FOREIGN KEY ("default_uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_raw_material_vendor" ADD CONSTRAINT "fnb_raw_material_vendor_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnb_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_raw_material_vendor" ADD CONSTRAINT "fnb_raw_material_vendor_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "fnb_vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_vendor_rate" ADD CONSTRAINT "fnb_vendor_rate_raw_material_vendor_id_fkey" FOREIGN KEY ("raw_material_vendor_id") REFERENCES "fnb_raw_material_vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_vendor_rate" ADD CONSTRAINT "fnb_vendor_rate_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_recipe_item" ADD CONSTRAINT "fnb_recipe_item_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "fnb_recipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_recipe_item" ADD CONSTRAINT "fnb_recipe_item_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnb_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_recipe_item" ADD CONSTRAINT "fnb_recipe_item_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_modifier_mapping" ADD CONSTRAINT "fnb_modifier_mapping_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_modifier_mapping" ADD CONSTRAINT "fnb_modifier_mapping_modifier_category_id_fkey" FOREIGN KEY ("modifier_category_id") REFERENCES "fnb_modifier_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_modifier_alternate_item_mapping" ADD CONSTRAINT "fnb_modifier_alternate_item_mapping_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_modifier_alternate_item_mapping" ADD CONSTRAINT "fnb_modifier_alternate_item_mapping_alt_item_id_fkey" FOREIGN KEY ("alt_item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_item_cost_price" ADD CONSTRAINT "fnb_item_cost_price_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_rate_card_split" ADD CONSTRAINT "fnb_rate_card_split_rate_card_id_fkey" FOREIGN KEY ("rate_card_id") REFERENCES "fnb_rate_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_price" ADD CONSTRAINT "fnb_price_rate_card_id_fkey" FOREIGN KEY ("rate_card_id") REFERENCES "fnb_rate_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_price" ADD CONSTRAINT "fnb_price_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_price_addition_setting" ADD CONSTRAINT "fnb_price_addition_setting_price_id_fkey" FOREIGN KEY ("price_id") REFERENCES "fnb_price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_purchase_order" ADD CONSTRAINT "fnb_purchase_order_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "fnb_vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_purchase_order_item" ADD CONSTRAINT "fnb_purchase_order_item_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "fnb_purchase_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_purchase_order_item" ADD CONSTRAINT "fnb_purchase_order_item_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnb_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_purchase_order_item" ADD CONSTRAINT "fnb_purchase_order_item_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_purchase_order_item" ADD CONSTRAINT "fnb_purchase_order_item_vendor_rate_id_fkey" FOREIGN KEY ("vendor_rate_id") REFERENCES "fnb_vendor_rate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_purchase_order_history" ADD CONSTRAINT "fnb_purchase_order_history_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "fnb_purchase_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_invoice" ADD CONSTRAINT "fnb_invoice_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "fnb_vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_invoice_item" ADD CONSTRAINT "fnb_invoice_item_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "fnb_invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock_in" ADD CONSTRAINT "fnb_stock_in_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "fnb_purchase_order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock_in" ADD CONSTRAINT "fnb_stock_in_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnb_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock_in" ADD CONSTRAINT "fnb_stock_in_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock" ADD CONSTRAINT "fnb_stock_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "fnb_store_management"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock" ADD CONSTRAINT "fnb_stock_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnb_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock" ADD CONSTRAINT "fnb_stock_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnb_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_stock_deduction_log" ADD CONSTRAINT "fnb_stock_deduction_log_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnb_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_sub_transaction" ADD CONSTRAINT "fnb_sub_transaction_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnb_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_sub_transaction" ADD CONSTRAINT "fnb_sub_transaction_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnb_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_transaction_split" ADD CONSTRAINT "fnb_transaction_split_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnb_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_reservation" ADD CONSTRAINT "fnb_reservation_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnb_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_customization_transaction" ADD CONSTRAINT "fnb_customization_transaction_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnb_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_customization_transaction" ADD CONSTRAINT "fnb_customization_transaction_customization_id_fkey" FOREIGN KEY ("customization_id") REFERENCES "fnb_customization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_item_wastage_log" ADD CONSTRAINT "fnb_item_wastage_log_wastage_id_fkey" FOREIGN KEY ("wastage_id") REFERENCES "fnb_wastage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnb_wastage_stock" ADD CONSTRAINT "fnb_wastage_stock_wastage_id_fkey" FOREIGN KEY ("wastage_id") REFERENCES "fnb_wastage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
