-- CreateTable
CREATE TABLE "fnd_food_category" (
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

    CONSTRAINT "fnd_food_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_category_content" (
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

    CONSTRAINT "fnd_category_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_station" (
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

    CONSTRAINT "fnd_station_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_vip" (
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

    CONSTRAINT "fnd_vip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_item" (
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

    CONSTRAINT "fnd_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_item_content" (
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

    CONSTRAINT "fnd_item_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_customization" (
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

    CONSTRAINT "fnd_customization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_customization_mapping" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "customization_id" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_customization_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_combo_mapping" (
    "id" SERIAL NOT NULL,
    "parent_item_id" INTEGER NOT NULL,
    "child_item_id" INTEGER NOT NULL,
    "quantity" DECIMAL(12,4) NOT NULL DEFAULT 1,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_combo_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_unit_of_measurement" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_unit_of_measurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_unit_conversion" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "from_uom_id" INTEGER NOT NULL,
    "to_uom_id" INTEGER NOT NULL,
    "factor" DECIMAL(18,8) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_unit_conversion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_raw_material_category" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_raw_material_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_raw_material" (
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

    CONSTRAINT "fnd_raw_material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_vendor" (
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

    CONSTRAINT "fnd_vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_raw_material_vendor" (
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

    CONSTRAINT "fnd_raw_material_vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_vendor_rate" (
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

    CONSTRAINT "fnd_vendor_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_recipe" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_combo" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_recipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_recipe_item" (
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

    CONSTRAINT "fnd_recipe_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_modifier_category" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_modifier_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_modifier_mapping" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "modifier_category_id" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_modifier_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_modifier_alternate_item_mapping" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "alt_item_id" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_modifier_alternate_item_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_item_cost_price" (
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

    CONSTRAINT "fnd_item_cost_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_rate_card" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_rate_card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_rate_card_split" (
    "id" SERIAL NOT NULL,
    "rate_card_id" INTEGER NOT NULL,
    "label" TEXT,
    "split_percent" DECIMAL(7,4),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_rate_card_split_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_price" (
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

    CONSTRAINT "fnd_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_price_addition_setting" (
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

    CONSTRAINT "fnd_price_addition_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_dynamic_pricing" (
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

    CONSTRAINT "fnd_dynamic_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_purchase_order" (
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

    CONSTRAINT "fnd_purchase_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_purchase_order_item" (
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

    CONSTRAINT "fnd_purchase_order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_purchase_order_history" (
    "id" SERIAL NOT NULL,
    "purchase_order_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "payload" JSONB,
    "created_by_user_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_purchase_order_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_invoice" (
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

    CONSTRAINT "fnd_invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_invoice_item" (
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

    CONSTRAINT "fnd_invoice_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_stock_in" (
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

    CONSTRAINT "fnd_stock_in_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_store_management" (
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

    CONSTRAINT "fnd_store_management_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_stock" (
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

    CONSTRAINT "fnd_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_transfer_stock_log" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "from_store_id" INTEGER,
    "to_store_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "status" TEXT,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_transfer_stock_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_physical_stock" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "store_id" INTEGER,
    "snapshot_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payload" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fnd_physical_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_stock_log" (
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

    CONSTRAINT "fnd_stock_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_stock_deduction_log" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "transaction_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_stock_deduction_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_transaction" (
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

    CONSTRAINT "fnd_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_sub_transaction" (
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

    CONSTRAINT "fnd_sub_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_transaction_split" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "amount" DECIMAL(14,4) NOT NULL,
    "payment_mode_id" INTEGER,
    "reference" TEXT,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_transaction_split_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_reservation" (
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

    CONSTRAINT "fnd_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_customization_transaction" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "customization_id" INTEGER NOT NULL,
    "extra_amount" DECIMAL(12,4),
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_customization_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_wastage" (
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

    CONSTRAINT "fnd_wastage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_item_wastage_log" (
    "id" SERIAL NOT NULL,
    "wastage_id" INTEGER NOT NULL,
    "item_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "uom_id" INTEGER,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_item_wastage_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_wastage_stock" (
    "id" SERIAL NOT NULL,
    "wastage_id" INTEGER NOT NULL,
    "store_id" INTEGER,
    "raw_material_id" INTEGER,
    "quantity" DECIMAL(18,6) NOT NULL,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fnd_wastage_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fnd_goods_return" (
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

    CONSTRAINT "fnd_goods_return_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fnd_food_category_organization_id_idx" ON "fnd_food_category"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_food_category_parent_id_idx" ON "fnd_food_category"("parent_id");

-- CreateIndex
CREATE INDEX "fnd_category_content_food_category_id_idx" ON "fnd_category_content"("food_category_id");

-- CreateIndex
CREATE INDEX "fnd_station_business_unit_id_idx" ON "fnd_station"("business_unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_station_organization_id_code_key" ON "fnd_station"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnd_vip_organization_id_idx" ON "fnd_vip"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_item_food_category_id_idx" ON "fnd_item"("food_category_id");

-- CreateIndex
CREATE INDEX "fnd_item_recipe_id_idx" ON "fnd_item"("recipe_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_item_organization_id_item_code_key" ON "fnd_item"("organization_id", "item_code");

-- CreateIndex
CREATE INDEX "fnd_item_content_item_id_idx" ON "fnd_item_content"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_customization_organization_id_code_key" ON "fnd_customization"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnd_customization_mapping_item_id_idx" ON "fnd_customization_mapping"("item_id");

-- CreateIndex
CREATE INDEX "fnd_customization_mapping_customization_id_idx" ON "fnd_customization_mapping"("customization_id");

-- CreateIndex
CREATE INDEX "fnd_combo_mapping_parent_item_id_idx" ON "fnd_combo_mapping"("parent_item_id");

-- CreateIndex
CREATE INDEX "fnd_combo_mapping_child_item_id_idx" ON "fnd_combo_mapping"("child_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_unit_of_measurement_organization_id_code_key" ON "fnd_unit_of_measurement"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnd_unit_conversion_from_uom_id_to_uom_id_idx" ON "fnd_unit_conversion"("from_uom_id", "to_uom_id");

-- CreateIndex
CREATE INDEX "fnd_raw_material_category_organization_id_idx" ON "fnd_raw_material_category"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_raw_material_category_id_idx" ON "fnd_raw_material"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_raw_material_organization_id_code_key" ON "fnd_raw_material"("organization_id", "code");

-- CreateIndex
CREATE INDEX "fnd_vendor_organization_id_idx" ON "fnd_vendor"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_raw_material_vendor_raw_material_id_vendor_id_idx" ON "fnd_raw_material_vendor"("raw_material_id", "vendor_id");

-- CreateIndex
CREATE INDEX "fnd_vendor_rate_raw_material_vendor_id_idx" ON "fnd_vendor_rate"("raw_material_vendor_id");

-- CreateIndex
CREATE INDEX "fnd_recipe_item_recipe_id_idx" ON "fnd_recipe_item"("recipe_id");

-- CreateIndex
CREATE INDEX "fnd_recipe_item_raw_material_id_idx" ON "fnd_recipe_item"("raw_material_id");

-- CreateIndex
CREATE INDEX "fnd_modifier_category_organization_id_idx" ON "fnd_modifier_category"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_modifier_mapping_item_id_idx" ON "fnd_modifier_mapping"("item_id");

-- CreateIndex
CREATE INDEX "fnd_modifier_mapping_modifier_category_id_idx" ON "fnd_modifier_mapping"("modifier_category_id");

-- CreateIndex
CREATE INDEX "fnd_modifier_alternate_item_mapping_item_id_idx" ON "fnd_modifier_alternate_item_mapping"("item_id");

-- CreateIndex
CREATE INDEX "fnd_modifier_alternate_item_mapping_alt_item_id_idx" ON "fnd_modifier_alternate_item_mapping"("alt_item_id");

-- CreateIndex
CREATE INDEX "fnd_item_cost_price_item_id_idx" ON "fnd_item_cost_price"("item_id");

-- CreateIndex
CREATE INDEX "fnd_item_cost_price_organization_id_business_unit_id_idx" ON "fnd_item_cost_price"("organization_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "fnd_rate_card_organization_id_idx" ON "fnd_rate_card"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_rate_card_split_rate_card_id_idx" ON "fnd_rate_card_split"("rate_card_id");

-- CreateIndex
CREATE INDEX "fnd_price_item_id_idx" ON "fnd_price"("item_id");

-- CreateIndex
CREATE INDEX "fnd_price_rate_card_id_idx" ON "fnd_price"("rate_card_id");

-- CreateIndex
CREATE INDEX "fnd_price_addition_setting_price_id_idx" ON "fnd_price_addition_setting"("price_id");

-- CreateIndex
CREATE INDEX "fnd_dynamic_pricing_organization_id_idx" ON "fnd_dynamic_pricing"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_dynamic_pricing_item_id_idx" ON "fnd_dynamic_pricing"("item_id");

-- CreateIndex
CREATE INDEX "fnd_purchase_order_vendor_id_idx" ON "fnd_purchase_order"("vendor_id");

-- CreateIndex
CREATE INDEX "fnd_purchase_order_organization_id_business_unit_id_idx" ON "fnd_purchase_order"("organization_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "fnd_purchase_order_item_purchase_order_id_idx" ON "fnd_purchase_order_item"("purchase_order_id");

-- CreateIndex
CREATE INDEX "fnd_purchase_order_item_raw_material_id_idx" ON "fnd_purchase_order_item"("raw_material_id");

-- CreateIndex
CREATE INDEX "fnd_purchase_order_history_purchase_order_id_idx" ON "fnd_purchase_order_history"("purchase_order_id");

-- CreateIndex
CREATE INDEX "fnd_invoice_vendor_id_idx" ON "fnd_invoice"("vendor_id");

-- CreateIndex
CREATE INDEX "fnd_invoice_item_invoice_id_idx" ON "fnd_invoice_item"("invoice_id");

-- CreateIndex
CREATE INDEX "fnd_stock_in_raw_material_id_idx" ON "fnd_stock_in"("raw_material_id");

-- CreateIndex
CREATE INDEX "fnd_stock_in_purchase_order_id_idx" ON "fnd_stock_in"("purchase_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_store_management_organization_id_business_unit_id_code_key" ON "fnd_store_management"("organization_id", "business_unit_id", "code");

-- CreateIndex
CREATE INDEX "fnd_stock_raw_material_id_idx" ON "fnd_stock"("raw_material_id");

-- CreateIndex
CREATE UNIQUE INDEX "fnd_stock_store_id_raw_material_id_key" ON "fnd_stock"("store_id", "raw_material_id");

-- CreateIndex
CREATE INDEX "fnd_transfer_stock_log_organization_id_idx" ON "fnd_transfer_stock_log"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_physical_stock_organization_id_idx" ON "fnd_physical_stock"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_stock_log_organization_id_idx" ON "fnd_stock_log"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_stock_deduction_log_transaction_id_idx" ON "fnd_stock_deduction_log"("transaction_id");

-- CreateIndex
CREATE INDEX "fnd_transaction_organization_id_order_code_idx" ON "fnd_transaction"("organization_id", "order_code");

-- CreateIndex
CREATE INDEX "fnd_sub_transaction_transaction_id_idx" ON "fnd_sub_transaction"("transaction_id");

-- CreateIndex
CREATE INDEX "fnd_sub_transaction_item_id_idx" ON "fnd_sub_transaction"("item_id");

-- CreateIndex
CREATE INDEX "fnd_transaction_split_transaction_id_idx" ON "fnd_transaction_split"("transaction_id");

-- CreateIndex
CREATE INDEX "fnd_reservation_organization_id_idx" ON "fnd_reservation"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_customization_transaction_transaction_id_idx" ON "fnd_customization_transaction"("transaction_id");

-- CreateIndex
CREATE INDEX "fnd_wastage_organization_id_idx" ON "fnd_wastage"("organization_id");

-- CreateIndex
CREATE INDEX "fnd_item_wastage_log_wastage_id_idx" ON "fnd_item_wastage_log"("wastage_id");

-- CreateIndex
CREATE INDEX "fnd_wastage_stock_wastage_id_idx" ON "fnd_wastage_stock"("wastage_id");

-- CreateIndex
CREATE INDEX "fnd_goods_return_organization_id_idx" ON "fnd_goods_return"("organization_id");

-- AddForeignKey
ALTER TABLE "fnd_food_category" ADD CONSTRAINT "fnd_food_category_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "fnd_food_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_category_content" ADD CONSTRAINT "fnd_category_content_food_category_id_fkey" FOREIGN KEY ("food_category_id") REFERENCES "fnd_food_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_item" ADD CONSTRAINT "fnd_item_food_category_id_fkey" FOREIGN KEY ("food_category_id") REFERENCES "fnd_food_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_item" ADD CONSTRAINT "fnd_item_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "fnd_recipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_item_content" ADD CONSTRAINT "fnd_item_content_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_customization_mapping" ADD CONSTRAINT "fnd_customization_mapping_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_customization_mapping" ADD CONSTRAINT "fnd_customization_mapping_customization_id_fkey" FOREIGN KEY ("customization_id") REFERENCES "fnd_customization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_combo_mapping" ADD CONSTRAINT "fnd_combo_mapping_parent_item_id_fkey" FOREIGN KEY ("parent_item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_combo_mapping" ADD CONSTRAINT "fnd_combo_mapping_child_item_id_fkey" FOREIGN KEY ("child_item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_unit_conversion" ADD CONSTRAINT "fnd_unit_conversion_from_uom_id_fkey" FOREIGN KEY ("from_uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_unit_conversion" ADD CONSTRAINT "fnd_unit_conversion_to_uom_id_fkey" FOREIGN KEY ("to_uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_raw_material" ADD CONSTRAINT "fnd_raw_material_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "fnd_raw_material_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_raw_material" ADD CONSTRAINT "fnd_raw_material_default_uom_id_fkey" FOREIGN KEY ("default_uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_raw_material_vendor" ADD CONSTRAINT "fnd_raw_material_vendor_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnd_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_raw_material_vendor" ADD CONSTRAINT "fnd_raw_material_vendor_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "fnd_vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_vendor_rate" ADD CONSTRAINT "fnd_vendor_rate_raw_material_vendor_id_fkey" FOREIGN KEY ("raw_material_vendor_id") REFERENCES "fnd_raw_material_vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_vendor_rate" ADD CONSTRAINT "fnd_vendor_rate_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_recipe_item" ADD CONSTRAINT "fnd_recipe_item_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "fnd_recipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_recipe_item" ADD CONSTRAINT "fnd_recipe_item_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnd_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_recipe_item" ADD CONSTRAINT "fnd_recipe_item_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_modifier_mapping" ADD CONSTRAINT "fnd_modifier_mapping_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_modifier_mapping" ADD CONSTRAINT "fnd_modifier_mapping_modifier_category_id_fkey" FOREIGN KEY ("modifier_category_id") REFERENCES "fnd_modifier_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_modifier_alternate_item_mapping" ADD CONSTRAINT "fnd_modifier_alternate_item_mapping_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_modifier_alternate_item_mapping" ADD CONSTRAINT "fnd_modifier_alternate_item_mapping_alt_item_id_fkey" FOREIGN KEY ("alt_item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_item_cost_price" ADD CONSTRAINT "fnd_item_cost_price_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_rate_card_split" ADD CONSTRAINT "fnd_rate_card_split_rate_card_id_fkey" FOREIGN KEY ("rate_card_id") REFERENCES "fnd_rate_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_price" ADD CONSTRAINT "fnd_price_rate_card_id_fkey" FOREIGN KEY ("rate_card_id") REFERENCES "fnd_rate_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_price" ADD CONSTRAINT "fnd_price_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_price_addition_setting" ADD CONSTRAINT "fnd_price_addition_setting_price_id_fkey" FOREIGN KEY ("price_id") REFERENCES "fnd_price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_purchase_order" ADD CONSTRAINT "fnd_purchase_order_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "fnd_vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_purchase_order_item" ADD CONSTRAINT "fnd_purchase_order_item_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "fnd_purchase_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_purchase_order_item" ADD CONSTRAINT "fnd_purchase_order_item_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnd_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_purchase_order_item" ADD CONSTRAINT "fnd_purchase_order_item_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_purchase_order_item" ADD CONSTRAINT "fnd_purchase_order_item_vendor_rate_id_fkey" FOREIGN KEY ("vendor_rate_id") REFERENCES "fnd_vendor_rate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_purchase_order_history" ADD CONSTRAINT "fnd_purchase_order_history_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "fnd_purchase_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_invoice" ADD CONSTRAINT "fnd_invoice_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "fnd_vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_invoice_item" ADD CONSTRAINT "fnd_invoice_item_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "fnd_invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock_in" ADD CONSTRAINT "fnd_stock_in_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "fnd_purchase_order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock_in" ADD CONSTRAINT "fnd_stock_in_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnd_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock_in" ADD CONSTRAINT "fnd_stock_in_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock" ADD CONSTRAINT "fnd_stock_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "fnd_store_management"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock" ADD CONSTRAINT "fnd_stock_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "fnd_raw_material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock" ADD CONSTRAINT "fnd_stock_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "fnd_unit_of_measurement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_stock_deduction_log" ADD CONSTRAINT "fnd_stock_deduction_log_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnd_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_sub_transaction" ADD CONSTRAINT "fnd_sub_transaction_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnd_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_sub_transaction" ADD CONSTRAINT "fnd_sub_transaction_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "fnd_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_transaction_split" ADD CONSTRAINT "fnd_transaction_split_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnd_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_reservation" ADD CONSTRAINT "fnd_reservation_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnd_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_customization_transaction" ADD CONSTRAINT "fnd_customization_transaction_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "fnd_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_customization_transaction" ADD CONSTRAINT "fnd_customization_transaction_customization_id_fkey" FOREIGN KEY ("customization_id") REFERENCES "fnd_customization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_item_wastage_log" ADD CONSTRAINT "fnd_item_wastage_log_wastage_id_fkey" FOREIGN KEY ("wastage_id") REFERENCES "fnd_wastage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fnd_wastage_stock" ADD CONSTRAINT "fnd_wastage_stock_wastage_id_fkey" FOREIGN KEY ("wastage_id") REFERENCES "fnd_wastage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
