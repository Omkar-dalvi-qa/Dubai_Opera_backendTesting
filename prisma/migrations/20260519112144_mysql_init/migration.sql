-- CreateTable
CREATE TABLE `fnb_food_category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `parent_id` INTEGER NULL,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_food_category_organization_id_idx`(`organization_id`),
    INDEX `fnb_food_category_parent_id_idx`(`parent_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_category_content` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `food_category_id` INTEGER NOT NULL,
    `locale` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_category_content_food_category_id_idx`(`food_category_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_station` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_station_business_unit_id_idx`(`business_unit_id`),
    UNIQUE INDEX `fnb_station_organization_id_code_key`(`organization_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_vip` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `rules_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_vip_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `food_category_id` INTEGER NULL,
    `recipe_id` INTEGER NULL,
    `item_code` VARCHAR(191) NOT NULL,
    `item_name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `item_is_veg` BOOLEAN NOT NULL DEFAULT true,
    `includes_egg` BOOLEAN NOT NULL DEFAULT false,
    `is_combo` BOOLEAN NOT NULL DEFAULT false,
    `has_modifiers` BOOLEAN NOT NULL DEFAULT false,
    `is_sellable` BOOLEAN NOT NULL DEFAULT true,
    `image_url` VARCHAR(191) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_item_food_category_id_idx`(`food_category_id`),
    INDEX `fnb_item_recipe_id_idx`(`recipe_id`),
    UNIQUE INDEX `fnb_item_organization_id_item_code_key`(`organization_id`, `item_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_item_content` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `item_id` INTEGER NOT NULL,
    `locale` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` TEXT NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_item_content_item_id_idx`(`item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_customization` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `extra_price` DECIMAL(12, 4) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `fnb_customization_organization_id_code_key`(`organization_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_customization_mapping` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `item_id` INTEGER NOT NULL,
    `customization_id` INTEGER NOT NULL,
    `is_required` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_customization_mapping_item_id_idx`(`item_id`),
    INDEX `fnb_customization_mapping_customization_id_idx`(`customization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_combo_mapping` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `parent_item_id` INTEGER NOT NULL,
    `child_item_id` INTEGER NOT NULL,
    `quantity` DECIMAL(12, 4) NOT NULL DEFAULT 1,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_combo_mapping_parent_item_id_idx`(`parent_item_id`),
    INDEX `fnb_combo_mapping_child_item_id_idx`(`child_item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_unit_of_measurement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `fnb_unit_of_measurement_organization_id_code_key`(`organization_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_unit_conversion` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `from_uom_id` INTEGER NOT NULL,
    `to_uom_id` INTEGER NOT NULL,
    `factor` DECIMAL(18, 8) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_unit_conversion_from_uom_id_to_uom_id_idx`(`from_uom_id`, `to_uom_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_raw_material_category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_raw_material_category_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_raw_material` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `category_id` INTEGER NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_rte` BOOLEAN NOT NULL DEFAULT false,
    `is_perishable` BOOLEAN NOT NULL DEFAULT false,
    `stock_alert_qty` DECIMAL(12, 4) NULL,
    `alert_uom_id` INTEGER NULL,
    `default_uom_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_raw_material_category_id_idx`(`category_id`),
    UNIQUE INDEX `fnb_raw_material_organization_id_code_key`(`organization_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_vendor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `address` TEXT NULL,
    `tax_id` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_vendor_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_raw_material_vendor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `raw_material_id` INTEGER NOT NULL,
    `vendor_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_raw_material_vendor_raw_material_id_vendor_id_idx`(`raw_material_id`, `vendor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_vendor_rate` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `raw_material_vendor_id` INTEGER NOT NULL,
    `uom_id` INTEGER NOT NULL,
    `rate` DECIMAL(12, 4) NOT NULL,
    `effective_from` DATETIME(3) NULL,
    `effective_to` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_vendor_rate_raw_material_vendor_id_idx`(`raw_material_vendor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_recipe` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_combo` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_recipe_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `recipe_id` INTEGER NOT NULL,
    `raw_material_id` INTEGER NOT NULL,
    `uom_id` INTEGER NOT NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `is_countable` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_recipe_item_recipe_id_idx`(`recipe_id`),
    INDEX `fnb_recipe_item_raw_material_id_idx`(`raw_material_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_modifier_category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_modifier_category_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_modifier_mapping` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `item_id` INTEGER NOT NULL,
    `modifier_category_id` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_modifier_mapping_item_id_idx`(`item_id`),
    INDEX `fnb_modifier_mapping_modifier_category_id_idx`(`modifier_category_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_modifier_alternate_item_mapping` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `item_id` INTEGER NOT NULL,
    `alt_item_id` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_modifier_alternate_item_mapping_item_id_idx`(`item_id`),
    INDEX `fnb_modifier_alternate_item_mapping_alt_item_id_idx`(`alt_item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_item_cost_price` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `item_id` INTEGER NOT NULL,
    `cost_price` DECIMAL(12, 4) NOT NULL,
    `currency_code` VARCHAR(191) NULL,
    `effective_from` DATETIME(3) NULL,
    `effective_to` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_item_cost_price_item_id_idx`(`item_id`),
    INDEX `fnb_item_cost_price_organization_id_business_unit_id_idx`(`organization_id`, `business_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_rate_card` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_rate_card_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_rate_card_split` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `rate_card_id` INTEGER NOT NULL,
    `label` VARCHAR(191) NULL,
    `split_percent` DECIMAL(7, 4) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_rate_card_split_rate_card_id_idx`(`rate_card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_price` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `rate_card_id` INTEGER NULL,
    `item_id` INTEGER NOT NULL,
    `base_price` DECIMAL(12, 4) NOT NULL,
    `tax_inclusive` BOOLEAN NOT NULL DEFAULT false,
    `currency_code` VARCHAR(191) NULL,
    `effective_from` DATETIME(3) NULL,
    `effective_to` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_price_item_id_idx`(`item_id`),
    INDEX `fnb_price_rate_card_id_idx`(`rate_card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_price_addition_setting` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `price_id` INTEGER NOT NULL,
    `charge_code` VARCHAR(191) NULL,
    `label` VARCHAR(191) NULL,
    `amount` DECIMAL(12, 4) NOT NULL,
    `is_percent` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_price_addition_setting_price_id_idx`(`price_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_dynamic_pricing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `item_id` INTEGER NULL,
    `rule_name` VARCHAR(191) NOT NULL,
    `rule_json` JSON NOT NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_dynamic_pricing_organization_id_idx`(`organization_id`),
    INDEX `fnb_dynamic_pricing_item_id_idx`(`item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_purchase_order` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `vendor_id` INTEGER NOT NULL,
    `po_number` VARCHAR(191) NULL,
    `po_date` DATETIME(3) NOT NULL,
    `total_amount` DECIMAL(14, 4) NOT NULL,
    `currency_code` VARCHAR(191) NULL,
    `status` VARCHAR(191) NULL,
    `is_locked` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_purchase_order_vendor_id_idx`(`vendor_id`),
    INDEX `fnb_purchase_order_organization_id_business_unit_id_idx`(`organization_id`, `business_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_purchase_order_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchase_order_id` INTEGER NOT NULL,
    `raw_material_id` INTEGER NOT NULL,
    `uom_id` INTEGER NOT NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `unit_price` DECIMAL(12, 4) NOT NULL,
    `line_total` DECIMAL(14, 4) NOT NULL,
    `vendor_rate_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_purchase_order_item_purchase_order_id_idx`(`purchase_order_id`),
    INDEX `fnb_purchase_order_item_raw_material_id_idx`(`raw_material_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_purchase_order_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchase_order_id` INTEGER NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `payload` JSON NULL,
    `created_by_user_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_purchase_order_history_purchase_order_id_idx`(`purchase_order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_invoice` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `vendor_id` INTEGER NULL,
    `invoice_number` VARCHAR(191) NULL,
    `invoice_date` DATETIME(3) NULL,
    `total_amount` DECIMAL(14, 4) NOT NULL,
    `currency_code` VARCHAR(191) NULL,
    `status` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_invoice_vendor_id_idx`(`vendor_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_invoice_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoice_id` INTEGER NOT NULL,
    `description` LONGTEXT NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `unit_price` DECIMAL(12, 4) NOT NULL,
    `line_total` DECIMAL(14, 4) NOT NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_invoice_item_invoice_id_idx`(`invoice_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_stock_in` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `purchase_order_id` INTEGER NULL,
    `raw_material_id` INTEGER NOT NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `uom_id` INTEGER NOT NULL,
    `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `grn_reference` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_stock_in_raw_material_id_idx`(`raw_material_id`),
    INDEX `fnb_stock_in_purchase_order_id_idx`(`purchase_order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_store_management` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `fnb_store_management_organization_id_business_unit_id_code_key`(`organization_id`, `business_unit_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_stock` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `store_id` INTEGER NOT NULL,
    `raw_material_id` INTEGER NOT NULL,
    `uom_id` INTEGER NOT NULL,
    `quantity_on_hand` DECIMAL(18, 6) NOT NULL DEFAULT 0,
    `reserved_qty` DECIMAL(18, 6) NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_stock_raw_material_id_idx`(`raw_material_id`),
    UNIQUE INDEX `fnb_stock_store_id_raw_material_id_key`(`store_id`, `raw_material_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_transfer_stock_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `from_store_id` INTEGER NULL,
    `to_store_id` INTEGER NULL,
    `raw_material_id` INTEGER NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `status` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_transfer_stock_log_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_physical_stock` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `store_id` INTEGER NULL,
    `snapshot_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `payload` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_physical_stock_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_stock_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `store_id` INTEGER NULL,
    `raw_material_id` INTEGER NULL,
    `delta_qty` DECIMAL(18, 6) NOT NULL,
    `reason` VARCHAR(191) NULL,
    `ref_type` VARCHAR(191) NULL,
    `ref_id` INTEGER NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_stock_log_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_stock_deduction_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `transaction_id` INTEGER NULL,
    `raw_material_id` INTEGER NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_stock_deduction_log_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_transaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `order_code` VARCHAR(191) NULL,
    `status` VARCHAR(191) NULL,
    `total_amount` DECIMAL(14, 4) NOT NULL,
    `currency_code` VARCHAR(191) NULL,
    `payment_mode_id` INTEGER NULL,
    `reservation_id` INTEGER NULL,
    `voucher_code` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_transaction_organization_id_order_code_idx`(`organization_id`, `order_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_sub_transaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `item_id` INTEGER NOT NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `unit_price` DECIMAL(12, 4) NOT NULL,
    `line_total` DECIMAL(14, 4) NOT NULL,
    `tax_amount` DECIMAL(12, 4) NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_sub_transaction_transaction_id_idx`(`transaction_id`),
    INDEX `fnb_sub_transaction_item_id_idx`(`item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_transaction_split` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `amount` DECIMAL(14, 4) NOT NULL,
    `payment_mode_id` INTEGER NULL,
    `reference` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_transaction_split_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_reservation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `transaction_id` INTEGER NULL,
    `expires_at` DATETIME(3) NULL,
    `status` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_reservation_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_customization_transaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `customization_id` INTEGER NOT NULL,
    `extra_amount` DECIMAL(12, 4) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_customization_transaction_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_wastage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `reason` VARCHAR(191) NULL,
    `wastage_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_wastage_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_item_wastage_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `wastage_id` INTEGER NOT NULL,
    `item_id` INTEGER NULL,
    `raw_material_id` INTEGER NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `uom_id` INTEGER NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_item_wastage_log_wastage_id_idx`(`wastage_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_wastage_stock` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `wastage_id` INTEGER NOT NULL,
    `store_id` INTEGER NULL,
    `raw_material_id` INTEGER NULL,
    `quantity` DECIMAL(18, 6) NOT NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `fnb_wastage_stock_wastage_id_idx`(`wastage_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fnb_goods_return` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `reference` VARCHAR(191) NULL,
    `status` VARCHAR(191) NULL,
    `total_amount` DECIMAL(14, 4) NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `fnb_goods_return_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `currency` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `symbol` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `currency_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `country` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `iso_code` VARCHAR(191) NULL,
    `currency_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `country_denomination` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `country_id` INTEGER NOT NULL,
    `value` DECIMAL(10, 2) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `city` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `country_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `languages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `is_translated` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `languages_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `image_set` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `image_set_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `genders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `organization_id` INTEGER NOT NULL,

    UNIQUE INDEX `genders_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `language_translations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `language_id` INTEGER NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `value` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_tickets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `status` ENUM('OPEN', 'IN_PROGRESS', 'CLOSED', 'RESOLVED', 'ASSIGNED') NOT NULL DEFAULT 'OPEN',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL DEFAULT 'LOW',
    `type` VARCHAR(191) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_ticket_tags` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `support_ticket_id` INTEGER NOT NULL,
    `tag` VARCHAR(191) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_ticket_comments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `support_ticket_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `comment` VARCHAR(191) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_ticket_attachments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `support_ticket_id` INTEGER NOT NULL,
    `file_url` VARCHAR(191) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_ticket_assignments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `support_ticket_id` INTEGER NOT NULL,
    `assigned_user_id` INTEGER NOT NULL,
    `assigned_by` INTEGER NULL,
    `is_auto_assigned` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `usersId` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_member` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `customer_id` INTEGER NOT NULL,
    `total_points` INTEGER NOT NULL DEFAULT 0,
    `tier_id` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `loyalty_member_customer_id_key`(`customer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_tier` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `min_points` INTEGER NOT NULL,
    `max_points` INTEGER NOT NULL,
    `earn_multiplier` DECIMAL(65, 30) NOT NULL DEFAULT 1.0,
    `redemption_cap` DECIMAL(65, 30) NULL,
    `perks_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `loyalty_tier_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_earn_rule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `min_spend_amount` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `spend_per_point` DECIMAL(65, 30) NOT NULL,
    `base_points` INTEGER NOT NULL,
    `is_first_time_only` BOOLEAN NOT NULL DEFAULT false,
    `tier_id` INTEGER NULL,
    `valid_from` DATETIME(3) NULL,
    `valid_until` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_redemption_rule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `tier_id` INTEGER NULL,
    `point_value_in_inr` DECIMAL(65, 30) NOT NULL,
    `min_redeem_points` INTEGER NULL,
    `max_redeem_points` INTEGER NULL,
    `daily_cap_points` INTEGER NULL,
    `weekly_cap_points` INTEGER NULL,
    `monthly_cap_points` INTEGER NULL,
    `yearly_cap_points` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_point_ledger` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `member_id` INTEGER NOT NULL,
    `transaction_id` INTEGER NULL,
    `points` INTEGER NOT NULL,
    `type` ENUM('EARN', 'REDEEM', 'ADJUST_ADD', 'ADJUST_DEDUCT', 'EXPIRED') NOT NULL,
    `description` LONGTEXT NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `loyalty_point_ledger_member_id_created_at_idx`(`member_id`, `created_at`),
    INDEX `loyalty_point_ledger_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_earn_rule_audit_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `rule_id` INTEGER NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `before` JSON NULL,
    `after` JSON NULL,
    `changed_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loyalty_earn_rule_audit_log_rule_id_idx`(`rule_id`),
    INDEX `loyalty_earn_rule_audit_log_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_redemption_rule_audit_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `rule_id` INTEGER NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `before` JSON NULL,
    `after` JSON NULL,
    `changed_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loyalty_redemption_rule_audit_log_rule_id_idx`(`rule_id`),
    INDEX `loyalty_redemption_rule_audit_log_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_manual_adjustment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `member_id` INTEGER NOT NULL,
    `admin_id` INTEGER NOT NULL,
    `points` INTEGER NOT NULL,
    `reason` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expertise` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `expertise_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_expertise_mapper` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `expertise_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_temporary` BOOLEAN NOT NULL DEFAULT false,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_expertise_mapper_user_id_expertise_id_is_deleted_key`(`user_id`, `expertise_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organization` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `logo_url` VARCHAR(191) NULL,
    `logo_url_light` VARCHAR(191) NULL,
    `logo_url_dark` VARCHAR(191) NULL,
    `code` VARCHAR(191) NULL,
    `registration_number` VARCHAR(191) NULL,
    `date_format` VARCHAR(191) NULL,
    `phone_primary` VARCHAR(191) NULL,
    `email_primary` VARCHAR(191) NULL,
    `currency_id` INTEGER NULL,
    `timezone_id` INTEGER NULL,
    `country_id` INTEGER NULL,
    `city_id` INTEGER NULL,
    `address_line1` VARCHAR(191) NULL,
    `smtp_host` VARCHAR(191) NULL,
    `smtp_port` VARCHAR(191) NULL,
    `smtp_username` VARCHAR(191) NULL,
    `smtp_password` VARCHAR(191) NULL,
    `smtp_from_email` VARCHAR(191) NULL,
    `smtp_from_name` VARCHAR(191) NULL,
    `reservation_expire_duration_mins` INTEGER NULL DEFAULT 10,
    `reservation_hold_duration_mins` INTEGER NULL DEFAULT 30,
    `has_location` BOOLEAN NOT NULL DEFAULT false,
    `has_sublocation` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `phone_country_code` VARCHAR(191) NULL,
    `has_calender_scheduler` BOOLEAN NOT NULL DEFAULT false,
    `has_movie_scheduler` BOOLEAN NOT NULL DEFAULT false,
    `has_fnb` BOOLEAN NOT NULL DEFAULT false,
    `has_event` BOOLEAN NOT NULL DEFAULT false,
    `has_course` BOOLEAN NOT NULL DEFAULT false,
    `has_cashcard` BOOLEAN NOT NULL DEFAULT false,
    `time_format` VARCHAR(191) NULL DEFAULT '24-hour',

    UNIQUE INDEX `organization_code_key`(`code`),
    INDEX `organization_is_deleted_idx`(`is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `timezone` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `abbreviation` VARCHAR(191) NOT NULL,
    `is_dst` BOOLEAN NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `country_id` INTEGER NULL,

    UNIQUE INDEX `timezone_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `designation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employment_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `token` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `country_id` INTEGER NULL,
    `currency_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `terminal_id` INTEGER NULL,

    INDEX `token_token_idx`(`token`),
    INDEX `token_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `emaar_pass_auth` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `emaar_pass_global_id` VARCHAR(128) NULL,
    `email` VARCHAR(191) NULL,
    `phone_number` VARCHAR(191) NULL,
    `first_name` VARCHAR(191) NULL,
    `last_name` VARCHAR(191) NULL,
    `access_token` VARCHAR(191) NOT NULL,
    `refresh_token` VARCHAR(191) NULL,
    `id_token` VARCHAR(191) NULL,
    `token_type` VARCHAR(32) NULL,
    `expires_in` INTEGER NULL,
    `expires_at` DATETIME(3) NULL,
    `id_token_claims` JSON NULL,
    `profile` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `customer_id` INTEGER NOT NULL,

    UNIQUE INDEX `emaar_pass_auth_email_key`(`email`),
    UNIQUE INDEX `emaar_pass_auth_customer_id_key`(`customer_id`),
    INDEX `emaar_pass_auth_customer_id_idx`(`customer_id`),
    INDEX `emaar_pass_auth_emaar_pass_global_id_idx`(`emaar_pass_global_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `mobile` VARCHAR(191) NULL,
    `first_name` VARCHAR(191) NULL,
    `last_name` VARCHAR(191) NULL,
    `password_hash` VARCHAR(191) NOT NULL,
    `is_verified` BOOLEAN NOT NULL DEFAULT false,
    `is_pos_user` BOOLEAN NOT NULL DEFAULT false,
    `is_supervisor` BOOLEAN NOT NULL DEFAULT false,
    `meta` JSON NULL,
    `last_login` DATETIME(3) NULL,
    `gender_id` INTEGER NULL,
    `date_of_birth` DATETIME(3) NULL,
    `date_of_joining` DATETIME(3) NULL,
    `role_id` INTEGER NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `designation_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `employment_typeId` INTEGER NULL,
    `is_super_admin` BOOLEAN NOT NULL DEFAULT false,
    `bio` VARCHAR(191) NULL,
    `business_unit_id` INTEGER NULL,
    `github_url` VARCHAR(191) NULL,
    `image_url` VARCHAR(191) NULL,
    `is_instructor` BOOLEAN NOT NULL DEFAULT false,
    `languages` JSON NOT NULL,
    `linkedin_url` VARCHAR(191) NULL,
    `location` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `shift_end_time` DATETIME(3) NULL,
    `shift_start_time` DATETIME(3) NULL,
    `sort_order_certifications` INTEGER NULL DEFAULT 0,
    `sort_order_education` INTEGER NULL DEFAULT 0,
    `sort_order_skills` INTEGER NULL DEFAULT 0,
    `sort_order_work_experience` INTEGER NULL DEFAULT 0,
    `twitter_url` VARCHAR(191) NULL,
    `website_url` VARCHAR(191) NULL,
    `years_experience` INTEGER NULL,

    INDEX `users_email_idx`(`email`),
    INDEX `users_organization_id_is_deleted_idx`(`organization_id`, `is_deleted`),
    INDEX `users_role_id_idx`(`role_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `instructor_skills` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `level` VARCHAR(191) NULL,
    `sort_order` INTEGER NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `instructor_skills_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `instructor_education` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `school_name` VARCHAR(191) NOT NULL,
    `degree` VARCHAR(191) NULL,
    `field_of_study` VARCHAR(191) NULL,
    `start_date` DATETIME(3) NULL,
    `end_date` DATETIME(3) NULL,
    `sort_order` INTEGER NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `instructor_certifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `url` VARCHAR(191) NULL,
    `expiration_date` DATETIME(3) NULL,
    `issue_date` DATETIME(3) NULL,
    `sort_order` INTEGER NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `instructor_work_experience` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `company_name` VARCHAR(191) NOT NULL,
    `position` VARCHAR(191) NULL,
    `start_date` DATETIME(3) NULL,
    `end_date` DATETIME(3) NULL,
    `description` JSON NOT NULL,
    `sort_order` INTEGER NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_reset_token` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `is_used` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `password_reset_token_token_key`(`token`),
    INDEX `password_reset_token_token_idx`(`token`),
    INDEX `password_reset_token_user_id_idx`(`user_id`),
    INDEX `password_reset_token_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_business_unit_map` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_business_unit_map_user_id_organization_id_business_unit_key`(`user_id`, `organization_id`, `business_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_location_map` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `bu_map_id` INTEGER NOT NULL,
    `location_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_location_map_user_id_bu_map_id_location_id_key`(`user_id`, `bu_map_id`, `location_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_sub_location_map` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `loc_map_id` INTEGER NOT NULL,
    `sub_location_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_sub_location_map_user_id_loc_map_id_sub_location_id_key`(`user_id`, `loc_map_id`, `sub_location_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `organization_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_unit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `logo_url` VARCHAR(191) NULL,
    `registration_number` VARCHAR(191) NULL,
    `phone_primary` VARCHAR(191) NULL,
    `phone_country_code` VARCHAR(191) NULL,
    `email_primary` VARCHAR(191) NULL,
    `country_id` INTEGER NULL,
    `city_id` INTEGER NULL,
    `address_line1` VARCHAR(191) NULL,
    `timezone_id` INTEGER NULL,
    `capacity_type` ENUM('FIXED', 'FLEXIBLE') NOT NULL,
    `cumulative_capacity` INTEGER NOT NULL,
    `is_franchise` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `closing_hours` DATETIME(3) NULL,
    `has_cashcard` BOOLEAN NOT NULL DEFAULT false,
    `has_course` BOOLEAN NOT NULL DEFAULT false,
    `interval` INTEGER NOT NULL DEFAULT 15,
    `opening_hours` DATETIME(3) NULL,
    `time_format_in_hrs` INTEGER NOT NULL DEFAULT 24,
    `has_event` BOOLEAN NOT NULL DEFAULT false,
    `is_paylater_allowed` BOOLEAN NOT NULL DEFAULT false,
    `paymentlink_expire_in_hours` INTEGER NOT NULL DEFAULT 24,
    `allow_product_grouping` BOOLEAN NOT NULL DEFAULT false,

    INDEX `business_unit_organization_id_is_deleted_idx`(`organization_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_unit_setting` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `business_unit_id` INTEGER NOT NULL,
    `setting_key` ENUM('SEAT_LAYOUT_SOCKET', 'EMAIL_SMTP', 'NOTIFICATIONS', 'INTEGRATION_WEBHOOK', 'PRINTING_DEFAULTS', 'REPORTING_EXPORT', 'UPG_NOON_PAYMENT_POS', 'UPG_NOON_PAYMENT_WEB') NOT NULL,
    `setting_metadata` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `business_unit_setting_business_unit_id_idx`(`business_unit_id`),
    UNIQUE INDEX `business_unit_setting_business_unit_id_setting_key_key`(`business_unit_id`, `setting_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_unit_instructor_roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `business_unit_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `venue_capacity` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `venue_type` ENUM('BUSINESS_UNIT', 'LOCATION', 'SUB_LOCATION') NOT NULL,
    `business_unit_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `ticket_class_id` INTEGER NOT NULL,
    `fixed_capacity` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_unit_role_mapper` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `role_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `business_unit_role_mapper_business_unit_id_organization_id_r_key`(`business_unit_id`, `organization_id`, `role_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_group` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menus` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `menu_group_id` INTEGER NOT NULL,
    `path` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `icon` VARCHAR(191) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `parent_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_menu_bookmark` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `menu_path` VARCHAR(191) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `user_menu_bookmark_user_id_idx`(`user_id`),
    INDEX `user_menu_bookmark_user_id_sort_order_idx`(`user_id`, `sort_order`),
    UNIQUE INDEX `user_menu_bookmark_user_id_menu_path_key`(`user_id`, `menu_path`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_menu_access` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `bussiness_unit_role_id` INTEGER NULL,
    `menu_id` INTEGER NOT NULL,
    `is_allowed` BOOLEAN NOT NULL DEFAULT true,
    `can_read` BOOLEAN NOT NULL DEFAULT true,
    `can_create` BOOLEAN NOT NULL DEFAULT true,
    `can_update` BOOLEAN NOT NULL DEFAULT true,
    `can_delete` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `business_unit_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `code` VARCHAR(191) NULL,
    `registration_number` VARCHAR(191) NULL,
    `phone_primary` VARCHAR(191) NULL,
    `email_primary` VARCHAR(191) NULL,
    `country_id` INTEGER NULL,
    `logo_url` VARCHAR(191) NULL,
    `address_line1` VARCHAR(191) NULL,
    `city_id` INTEGER NULL,
    `timezone_id` INTEGER NULL,
    `latitude` DECIMAL(65, 30) NULL,
    `longitude` DECIMAL(65, 30) NULL,
    `capacity_type` ENUM('FIXED', 'FLEXIBLE') NOT NULL,
    `cumulative_capacity` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `phone_country_code` VARCHAR(191) NULL,

    INDEX `location_business_unit_id_is_deleted_idx`(`business_unit_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sub_location` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `location_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `code` VARCHAR(191) NULL,
    `registration_number` VARCHAR(191) NULL,
    `phone_primary` VARCHAR(191) NULL,
    `email_primary` VARCHAR(191) NULL,
    `capacity_type` ENUM('FIXED', 'FLEXIBLE') NOT NULL,
    `cumulative_capacity` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `phone_country_code` VARCHAR(191) NULL,

    INDEX `sub_location_location_id_is_deleted_idx`(`location_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `screen` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `active_screen_layout_id` INTEGER NULL,

    UNIQUE INDEX `screen_active_screen_layout_id_key`(`active_screen_layout_id`),
    INDEX `screen_location_id_idx`(`location_id`),
    INDEX `screen_sub_location_id_idx`(`sub_location_id`),
    INDEX `screen_business_unit_id_idx`(`business_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `screen_layout` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `screen_id` INTEGER NOT NULL,
    `label` VARCHAR(191) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_draft` BOOLEAN NOT NULL DEFAULT true,
    `published_at` DATETIME(3) NULL,
    `sl_row_num_tot` INTEGER NOT NULL DEFAULT 0,
    `sl_col_num_tot` INTEGER NOT NULL DEFAULT 0,
    `layout_seats` JSON NULL,
    `screen_meta_data` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `chart_id` VARCHAR(191) NULL,

    UNIQUE INDEX `screen_layout_chart_id_key`(`chart_id`),
    INDEX `screen_layout_screen_id_idx`(`screen_id`),
    INDEX `screen_layout_screen_id_sort_order_idx`(`screen_id`, `sort_order`),
    INDEX `screen_layout_screen_id_is_draft_idx`(`screen_id`, `is_draft`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `screen_layout_capacity` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `screen_layout_id` INTEGER NOT NULL,
    `ticket_class_id` INTEGER NOT NULL,
    `capacity` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `screen_layout_capacity_screen_layout_id_idx`(`screen_layout_id`),
    INDEX `screen_layout_capacity_ticket_class_id_idx`(`ticket_class_id`),
    UNIQUE INDEX `screen_layout_capacity_screen_layout_id_ticket_class_id_key`(`screen_layout_id`, `ticket_class_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `seats` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `screen_layout_id` INTEGER NOT NULL,
    `row` INTEGER NULL,
    `name` VARCHAR(191) NULL,
    `col` INTEGER NULL,
    `ticket_class_id` INTEGER NULL,
    `status` INTEGER NULL,
    `group_id` INTEGER NULL,
    `reserve_type_id` INTEGER NULL,
    `seat_id` VARCHAR(191) NOT NULL,
    `Xposition` DOUBLE NULL,
    `Yposition` DOUBLE NULL,
    `rotation` INTEGER NULL,
    `is_table_seat` BOOLEAN NULL,
    `is_round` BOOLEAN NULL,
    `zone_id` VARCHAR(191) NULL,
    `zone_name` VARCHAR(191) NULL,
    `gate_id` VARCHAR(191) NULL,
    `gate_name` VARCHAR(191) NULL,
    `seat_type` ENUM('NORMAL', 'WHEELCHAIR') NULL DEFAULT 'NORMAL',
    `is_standing_section` BOOLEAN NULL DEFAULT false,
    `standing_id` VARCHAR(191) NULL,
    `standing_name` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `seats_seat_id_idx`(`seat_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `layout_geometry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `screen_layout_id` INTEGER NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `geometry` JSON NULL,

    INDEX `layout_geometry_screen_layout_id_idx`(`screen_layout_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_seat` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_id` INTEGER NOT NULL,
    `row` INTEGER NOT NULL,
    `col` INTEGER NOT NULL,
    `status` ENUM('AVAILABLE', 'BOOKED', 'RESERVED') NOT NULL DEFAULT 'AVAILABLE',
    `category` VARCHAR(128) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `seat_label` VARCHAR(64) NULL,
    `is_round` BOOLEAN NOT NULL DEFAULT false,
    `world_x` DOUBLE NULL,
    `world_y` DOUBLE NULL,
    `zone_id` VARCHAR(128) NULL,
    `zone_name` VARCHAR(128) NULL,
    `gate_id` VARCHAR(128) NULL,
    `gate_name` VARCHAR(128) NULL,

    INDEX `event_seat_event_id_row_col_idx`(`event_id`, `row`, `col`),
    INDEX `event_seat_event_id_world_x_world_y_idx`(`event_id`, `world_x`, `world_y`),
    INDEX `event_seat_event_id_zone_id_idx`(`event_id`, `zone_id`),
    UNIQUE INDEX `event_seat_event_id_row_col_key`(`event_id`, `row`, `col`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `value` DECIMAL(65, 30) NOT NULL,
    `type` ENUM('PERCENTAGE', 'FIXED') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organization_tax_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `tax_type_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `integration` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `settings` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `integration_organization_id_idx`(`organization_id`),
    UNIQUE INDEX `integration_organization_id_title_is_deleted_key`(`organization_id`, `title`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_unit_tax_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `business_unit_id` INTEGER NOT NULL,
    `tax_type_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `business_unit_tax_type_business_unit_id_idx`(`business_unit_id`),
    INDEX `business_unit_tax_type_tax_type_id_idx`(`tax_type_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_tax_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `location_id` INTEGER NOT NULL,
    `tax_type_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sub_location_tax_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sub_location_id` INTEGER NOT NULL,
    `tax_type_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `time_slot_range` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `start_time` DATETIME(3) NOT NULL,
    `end_time` DATETIME(3) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `time_slot_range_is_deleted_idx`(`is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `time_slot_distribution_mapper` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `time_slot_range_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `time_slot_distribution_mapper_business_unit_id_idx`(`business_unit_id`),
    INDEX `time_slot_distribution_mapper_time_slot_range_id_idx`(`time_slot_range_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `entity` VARCHAR(191) NULL,
    `entity_id` VARCHAR(191) NULL,
    `ip_address` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,

    INDEX `audit_log_entity_entity_id_idx`(`entity`(100), `entity_id`(100)),
    INDEX `audit_log_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ticket_class` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `color` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ticket_class_organization_id_is_deleted_idx`(`organization_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ticket_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `image_url` VARCHAR(191) NULL,
    `valid_from` DATETIME(3) NULL,
    `refundable` BOOLEAN NOT NULL DEFAULT false,
    `transferable` BOOLEAN NOT NULL DEFAULT false,
    `allow_reschedule` BOOLEAN NOT NULL DEFAULT false,
    `rules_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ticket_type_organization_id_is_deleted_idx`(`organization_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_card` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `color` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `price_on_class` BOOLEAN NOT NULL DEFAULT true,

    INDEX `price_card_business_unit_id_is_deleted_idx`(`business_unit_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_card_class` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `price_card_id` INTEGER NOT NULL,
    `ticket_class_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `det_type_code` VARCHAR(191) NULL,
    `det_category_id` INTEGER NULL,
    `det_category_code` VARCHAR(191) NULL,
    `det_section_name` VARCHAR(191) NULL,
    `det_type_id` VARCHAR(191) NULL,
    `price` DECIMAL(10, 2) NULL,

    INDEX `price_card_class_price_card_id_idx`(`price_card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_card_ticket_types` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `price_card_class_id` INTEGER NOT NULL,
    `ticket_type_id` INTEGER NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `price_card_ticket_types_price_card_class_id_idx`(`price_card_class_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_pricing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `class_label` VARCHAR(191) NULL,
    `ticket_class_id` INTEGER NOT NULL,
    `ticket_type_id` INTEGER NOT NULL,
    `det_category` VARCHAR(191) NULL,
    `det_category_id` VARCHAR(191) NULL,
    `det_section` VARCHAR(191) NULL,
    `det_section_code` VARCHAR(191) NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `pricing_tag` ENUM('REGULAR', 'DISCOUNTED', 'COMPLIMENTRY') NOT NULL DEFAULT 'REGULAR',
    `det_pricing` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `event_pricing_product_id_idx`(`product_id`),
    INDEX `event_pricing_ticket_class_id_idx`(`ticket_class_id`),
    INDEX `event_pricing_ticket_type_id_idx`(`ticket_type_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_pricing_schedule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_pricing_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `event_pricing_schedule_event_pricing_id_idx`(`event_pricing_id`),
    INDEX `event_pricing_schedule_schedule_id_idx`(`schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_pricing_sale_channel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_pricing_id` INTEGER NOT NULL,
    `sale_channel_id` INTEGER NOT NULL,
    `distributor_ids` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `event_pricing_sale_channel_event_pricing_id_idx`(`event_pricing_id`),
    INDEX `event_pricing_sale_channel_sale_channel_id_idx`(`sale_channel_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_pricing_vouchers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_pricing_id` INTEGER NOT NULL,
    `voucher_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `event_pricing_vouchers_event_pricing_id_idx`(`event_pricing_id`),
    INDEX `event_pricing_vouchers_voucher_id_idx`(`voucher_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_time_slot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `time_slot_range_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_time_slot_product_id_time_slot_range_id_is_deleted_key`(`product_id`, `time_slot_range_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pricing_rule_template` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `product_id` INTEGER NOT NULL,
    `days_of_week` JSON NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pricing_rule_template_sale_channel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pricing_rule_template_id` INTEGER NOT NULL,
    `sale_channel_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `template_configurations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pricing_rule_template_id` INTEGER NOT NULL,
    `date_from` DATETIME(3) NOT NULL,
    `date_to` DATETIME(3) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `priority_order` INTEGER NOT NULL DEFAULT 0,
    `is_allow_override` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `template_configurations_config` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `template_configurations_id` INTEGER NOT NULL,
    `day_of_week` VARCHAR(191) NOT NULL,
    `price_card_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `product_time_slot_id` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NULL,
    `business_unit_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `days_of_week` VARCHAR(191) NOT NULL,
    `time_slots` INTEGER NULL,
    `start_datetime` DATETIME(3) NULL,
    `end_datetime` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `det_performance_code` VARCHAR(191) NULL,

    INDEX `schedule_business_unit_id_is_deleted_idx`(`business_unit_id`, `is_deleted`),
    INDEX `schedule_start_datetime_end_datetime_idx`(`start_datetime`, `end_datetime`),
    INDEX `schedule_start_datetime_idx`(`start_datetime`),
    INDEX `schedule_end_datetime_idx`(`end_datetime`),
    INDEX `schedule_product_id_is_deleted_idx`(`product_id`, `is_deleted`),
    INDEX `schedule_time_slots_idx`(`time_slots`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_sale_channel_override` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `schedule_id` INTEGER NOT NULL,
    `sale_channel_id` INTEGER NOT NULL,
    `distributor_ids` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `schedule_sale_channel_override_schedule_id_idx`(`schedule_id`),
    INDEX `schedule_sale_channel_override_sale_channel_id_idx`(`sale_channel_id`),
    UNIQUE INDEX `schedule_sale_channel_override_schedule_id_sale_channel_id_key`(`schedule_id`, `sale_channel_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_price_card` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `schedule_id` INTEGER NOT NULL,
    `price_card_id` INTEGER NOT NULL,
    `sale_channel_id` INTEGER NULL,
    `voucher_id` INTEGER NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_price_override` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `schedule_id` INTEGER NOT NULL,
    `price_card_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `schedule_price_override_schedule_id_idx`(`schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_capacity_record` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `ticket_class_id` INTEGER NOT NULL,
    `remaining_capacity` INTEGER NOT NULL,
    `reserved_capacity` INTEGER NOT NULL,
    `sold_capacity` INTEGER NOT NULL,
    `total_capacity` INTEGER NOT NULL,
    `is_flexible` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `schedule_capacity_record_product_id_is_deleted_idx`(`product_id`, `is_deleted`),
    INDEX `schedule_capacity_record_schedule_id_idx`(`schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `product_type` ENUM('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD') NULL,

    INDEX `category_is_deleted_idx`(`is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_type` ENUM('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD') NOT NULL,
    `sku` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `short_description` VARCHAR(191) NULL,
    `base_price_card_id` INTEGER NULL,
    `is_tax_inclusive` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED', 'PRIVATE', 'OPEN_TO_SALE', 'SALE_OPENING_SOON') NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `business_unit_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `category_id` INTEGER NULL,
    `accessibility_notes` VARCHAR(191) NULL,
    `course_type` ENUM('FIXED', 'FLEXIBLE') NULL,
    `days_of_week` JSON NOT NULL,
    `end_date` DATETIME(3) NULL,
    `format` ENUM('ONLINE', 'IN_PERSON') NULL,
    `instructor_notes` VARCHAR(191) NULL,
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `is_virtual` BOOLEAN NOT NULL DEFAULT false,
    `learning_objectives` JSON NOT NULL,
    `materials_included` JSON NOT NULL,
    `materials_required` JSON NOT NULL,
    `max_age` INTEGER NULL,
    `max_capacity` INTEGER NULL,
    `meeting_link` VARCHAR(191) NULL,
    `meeting_platform` VARCHAR(191) NULL,
    `min_age` INTEGER NULL,
    `participant_notes` VARCHAR(191) NULL,
    `prerequisites` JSON NOT NULL,
    `registration_end` DATETIME(3) NULL,
    `registration_start` DATETIME(3) NULL,
    `skill_level` ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL') NULL,
    `start_date` DATETIME(3) NULL,
    `thumbnail_url` VARCHAR(191) NULL,
    `total_days` INTEGER NULL,
    `private_sessions` BOOLEAN NOT NULL DEFAULT false,
    `is_grouping` BOOLEAN NOT NULL DEFAULT false,
    `event_cast_and_crew_description` VARCHAR(191) NULL,
    `event_dress_code_description` VARCHAR(191) NULL,
    `event_dress_code_image_url` VARCHAR(191) NULL,
    `event_terms_and_conditions` VARCHAR(191) NULL,
    `event_timeline_heading` VARCHAR(191) NULL,
    `event_timeline_subheading` VARCHAR(191) NULL,
    `event_timeline_programme` VARCHAR(191) NULL,
    `event_media_url` VARCHAR(191) NULL,
    `event_thumbnail_url` VARCHAR(191) NULL,
    `event_seo_description` VARCHAR(191) NULL,
    `event_seo_image_alt_text` VARCHAR(191) NULL,
    `event_seo_image_url` VARCHAR(191) NULL,
    `event_seo_keywords` JSON NOT NULL,
    `event_seo_title` VARCHAR(191) NULL,
    `slug` VARCHAR(191) NOT NULL,
    `event_series_id` INTEGER NULL,
    `event_season_id` INTEGER NULL,
    `event_default_duration` INTEGER NULL,
    `draft_password` VARCHAR(191) NULL,
    `voucher_id` INTEGER NULL,
    `screen_id` INTEGER NULL,

    INDEX `product_business_unit_id_is_deleted_idx`(`business_unit_id`, `is_deleted`),
    INDEX `product_category_id_idx`(`category_id`),
    INDEX `product_created_at_idx`(`created_at`),
    INDEX `product_event_series_id_idx`(`event_series_id`),
    INDEX `product_organization_id_is_deleted_idx`(`organization_id`, `is_deleted`),
    INDEX `product_product_type_is_deleted_idx`(`product_type`, `is_deleted`),
    INDEX `product_status_is_deleted_idx`(`status`, `is_deleted`),
    UNIQUE INDEX `product_organization_id_sku_key`(`organization_id`, `sku`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_translation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `language_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `short_description` VARCHAR(191) NULL,
    `event_terms_and_conditions` VARCHAR(191) NULL,
    `event_dress_code_description` VARCHAR(191) NULL,
    `event_timeline_heading` VARCHAR(191) NULL,
    `event_timeline_subheading` VARCHAR(191) NULL,
    `event_timeline_programme` VARCHAR(191) NULL,
    `event_cast_and_crew_description` VARCHAR(191) NULL,
    `event_thumbnail_url` VARCHAR(191) NULL,
    `event_media_url` VARCHAR(191) NULL,
    `event_seo_title` VARCHAR(191) NULL,
    `event_seo_description` VARCHAR(191) NULL,
    `event_seo_keywords` JSON NOT NULL,
    `event_seo_image_url` VARCHAR(191) NULL,
    `event_seo_image_alt_text` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `product_translation_product_id_idx`(`product_id`),
    UNIQUE INDEX `product_translation_product_id_language_id_key`(`product_id`, `language_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_organiser` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `organiser_id` INTEGER NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `event_organiser_organiser_id_idx`(`organiser_id`),
    INDEX `event_organiser_product_id_idx`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_event_presenter` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `presenter_id` INTEGER NOT NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `product_event_presenter_presenter_id_idx`(`presenter_id`),
    INDEX `product_event_presenter_product_id_idx`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `private_session_config` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `parent_product_id` INTEGER NOT NULL,
    `linked_product_id` INTEGER NULL,
    `price_card_id` INTEGER NOT NULL,
    `pricing_type` ENUM('PER_MINUTE', 'PER_HOUR', 'FIXED') NOT NULL,
    `min_duration` INTEGER NULL,
    `max_duration` INTEGER NULL,
    `min_enrollment` INTEGER NOT NULL DEFAULT 1,
    `max_enrollment` INTEGER NOT NULL DEFAULT 1,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `instructor_id` INTEGER NULL,
    `attribute_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_instructor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `instructor_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_module` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `content` VARCHAR(191) NULL,
    `module_number` INTEGER NOT NULL,
    `learning_objectives` JSON NOT NULL,
    `resources` JSON NOT NULL,
    `sort_order` INTEGER NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_image` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `image_url` VARCHAR(191) NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `image_set_id` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attribute` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `attribute_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attribute_value` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `attribute_id` INTEGER NOT NULL,
    `value` VARCHAR(191) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_attribute_value` (
    `product_id` INTEGER NOT NULL,
    `attribute_id` INTEGER NOT NULL,
    `additionalPrice` DECIMAL(10, 2) NULL,

    PRIMARY KEY (`product_id`, `attribute_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `addon` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `product_type` ENUM('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD') NOT NULL DEFAULT 'SINGLE',
    `is_required` BOOLEAN NOT NULL DEFAULT false,
    `quantity_equals_ticket_count` BOOLEAN NOT NULL DEFAULT false,
    `default_stock_quantity` INTEGER NOT NULL DEFAULT 0,
    `image_url` VARCHAR(191) NULL,
    `price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `show_on_product_page` BOOLEAN NOT NULL DEFAULT true,
    `days_of_week` JSON NOT NULL,
    `valid_from` DATETIME(3) NULL,
    `valid_to` DATETIME(3) NULL,

    INDEX `addon_is_deleted_is_active_idx`(`is_deleted`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `addon_availability` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `addon_id` INTEGER NOT NULL,
    `start_time` DATETIME(3) NOT NULL,
    `end_time` DATETIME(3) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `addon_availability_addon_id_idx`(`addon_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `addon_schedule_stock` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `addon_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,

    INDEX `addon_schedule_stock_product_id_idx`(`product_id`),
    INDEX `addon_schedule_stock_addon_id_idx`(`addon_id`),
    INDEX `addon_schedule_stock_schedule_id_idx`(`schedule_id`),
    UNIQUE INDEX `addon_schedule_stock_product_id_addon_id_schedule_id_key`(`product_id`, `addon_id`, `schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_addon` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `addon_id` INTEGER NOT NULL,

    UNIQUE INDEX `product_addon_product_id_addon_id_key`(`product_id`, `addon_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_distribution_channel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `product_distribution_channel_business_unit_id_idx`(`business_unit_id`),
    INDEX `product_distribution_channel_product_id_idx`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bundle` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `parent_product_id` INTEGER NOT NULL,
    `child_product_id` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `isMandatory` BOOLEAN NOT NULL DEFAULT true,
    `discountType` ENUM('NONE', 'PERCENT', 'FIXED') NOT NULL DEFAULT 'NONE',
    `discountValue` DECIMAL(10, 2) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_price` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `price_card_id` INTEGER NULL,
    `sale_channel_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `product_price_product_id_is_deleted_idx`(`product_id`, `is_deleted`),
    INDEX `product_price_sale_channel_id_idx`(`sale_channel_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_access_rules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ruleType` ENUM('FIXED_DATE', 'DATE_RANGE', 'RELATIVE_DAYS', 'TIME_RANGE', 'USAGE_LIMIT') NOT NULL,
    `validFrom` DATETIME(3) NULL,
    `validTo` DATETIME(3) NULL,
    `valid_days_from_issue` INTEGER NULL,
    `time_slot_range_id` INTEGER NULL,
    `maxDailyUses` INTEGER NULL,
    `maxTotalUses` INTEGER NULL,
    `maxHourlyUses` INTEGER NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `isBlockingRule` BOOLEAN NOT NULL DEFAULT false,
    `isStackable` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,

    INDEX `wp_product_access_rules_time_slot_range_id_idx`(`time_slot_range_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `access_rule_product` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `access_rule_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `access_rule_product_product_id_idx`(`product_id`),
    UNIQUE INDEX `access_rule_product_access_rule_id_product_id_key`(`access_rule_id`, `product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_template` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `business_unit_id` INTEGER NOT NULL,
    `instructor_id` INTEGER NULL,
    `instructor_role_id` INTEGER NULL,
    `month` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `start_time` DATETIME(3) NOT NULL,
    `end_time` DATETIME(3) NOT NULL,
    `used_dates` JSON NOT NULL,
    `schedule_type` ENUM('COURSE', 'ROLE', 'PRIVATE_SESSION', 'BREAK') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_schedule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `business_unit_id` INTEGER NOT NULL,
    `instructor_id` INTEGER NULL,
    `time_slot_id` INTEGER NULL,
    `attribute_id` INTEGER NULL,
    `group_identifier_key` VARCHAR(191) NULL,
    `date` DATETIME(3) NOT NULL,
    `start_time` DATETIME(3) NULL,
    `end_time` DATETIME(3) NULL,
    `schedule_type` ENUM('COURSE', 'ROLE', 'PRIVATE_SESSION', 'BREAK') NOT NULL,
    `course_id` INTEGER NULL,
    `instructor_role_id` INTEGER NULL,
    `customer_name` VARCHAR(191) NULL,
    `customer_email` VARCHAR(191) NULL,
    `customer_phone` VARCHAR(191) NULL,
    `is_paid` BOOLEAN NOT NULL DEFAULT false,
    `schedule_Status` ENUM('SCHEDULED', 'BOOKED', 'CANCELLED', 'UNAVAILABLE') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `customer_country_code` VARCHAR(191) NULL,

    INDEX `course_schedule_business_unit_id_date_idx`(`business_unit_id`, `date`),
    INDEX `course_schedule_course_id_idx`(`course_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `instructor_rotation` (
    `course_id` INTEGER NOT NULL,
    `last_instructor_id` INTEGER NOT NULL,

    PRIMARY KEY (`course_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_schedule_customer_mapper` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `course_schedule_id` INTEGER NOT NULL,
    `customer_id` INTEGER NULL,
    `transaction_id` INTEGER NULL,
    `enrollment_id` INTEGER NULL,
    `attribute_id` INTEGER NULL,
    `date` DATETIME(3) NULL,
    `day` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'ATTENDED', 'ABSENT', 'CANCELLED', 'POSTPONED') NOT NULL,
    `postponed_date` DATETIME(3) NULL,
    `postponed_reason` VARCHAR(191) NULL,
    `postponed_to_date` DATETIME(3) NULL,
    `comments` VARCHAR(191) NULL,
    `rating` INTEGER NULL,
    `feedback` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `course_schedule_customer_mapper_course_schedule_id_idx`(`course_schedule_id`),
    INDEX `course_schedule_customer_mapper_customer_id_idx`(`customer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_enrollment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `customer_id` INTEGER NOT NULL,
    `transaction_id` INTEGER NOT NULL,
    `enrollment_status` ENUM('PENDING', 'ENROLLED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `course_enrollment_customer_id_idx`(`customer_id`),
    INDEX `course_enrollment_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_session` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `time_slot_id` INTEGER NULL,
    `attribute_id` INTEGER NULL,
    `instructor_id` INTEGER NULL,
    `session_dates` JSON NOT NULL,
    `days_of_week` JSON NOT NULL,
    `excluded_dates` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `course_session_product_id_idx`(`product_id`),
    INDEX `course_session_time_slot_id_idx`(`time_slot_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_pricing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `days_per_week` INTEGER NULL,
    `session_count` INTEGER NULL,
    `pricing_type` VARCHAR(191) NULL,
    `price_card_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `course_pricing_product_id_idx`(`product_id`),
    INDEX `course_pricing_price_card_id_idx`(`price_card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_access_date_overrides` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `access_rule_id` INTEGER NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `maxDailyUsesOverride` INTEGER NULL,
    `isBlocked` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_redemptions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `access_rule_id` INTEGER NOT NULL,
    `redeemedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pricing_rule_master` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_pricing_rules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `ruleType` ENUM('DATE_RANGE', 'FIXED_DATE', 'TIME_RANGE', 'DAYS', 'ALWAYS') NOT NULL,
    `price_card_id` INTEGER NULL,
    `business_unit_id` INTEGER NULL,
    `validFrom` DATETIME(3) NULL,
    `validTo` DATETIME(3) NULL,
    `time_slot_range_id` INTEGER NULL,
    `sale_channel_id` INTEGER NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `isStackable` BOOLEAN NOT NULL DEFAULT false,
    `isBlocking` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `pricing_rule_master_id` INTEGER NULL,

    INDEX `wp_product_pricing_rules_business_unit_id_is_deleted_idx`(`business_unit_id`, `is_deleted`),
    INDEX `wp_product_pricing_rules_sale_channel_id_idx`(`sale_channel_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_pricing_rule_products` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pricing_rule_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `time_slot_range_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `wp_product_pricing_rule_products_product_id_idx`(`product_id`),
    UNIQUE INDEX `wp_product_pricing_rule_products_pricing_rule_id_product_id_key`(`pricing_rule_id`, `product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_pricing_rule_dates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pricing_rule_id` INTEGER NOT NULL,
    `date` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wp_product_pricing_rule_weekdays` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pricing_rule_id` INTEGER NOT NULL,
    `dayOfWeek` ENUM('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN') NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `address` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `zip` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_by` VARCHAR(191) NULL,
    `updated_at` DATETIME(3) NOT NULL,
    `det_customer_id` INTEGER NULL,
    `areaCode` VARCHAR(191) NULL,
    `countryCode` VARCHAR(191) NULL,
    `dateOfBirth` VARCHAR(191) NULL,
    `nationality` VARCHAR(191) NULL,

    INDEX `customer_email_idx`(`email`),
    INDEX `customer_is_deleted_idx`(`is_deleted`),
    INDEX `customer_phone_idx`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_number` VARCHAR(191) NOT NULL,
    `terminal_id` INTEGER NULL,
    `user_id` INTEGER NULL,
    `customer_name` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `status` ENUM('ACTIVE', 'ON_HOLD', 'EXPIRED', 'CANCELLED', 'CONVERTED') NOT NULL DEFAULT 'ACTIVE',
    `expires_at` DATETIME(3) NOT NULL,
    `hold_count` INTEGER NOT NULL DEFAULT 0,
    `discount_type` ENUM('NONE', 'PERCENT', 'FIXED') NOT NULL DEFAULT 'NONE',
    `discount_code` VARCHAR(191) NULL,
    `addon_amount` DECIMAL(10, 2) NULL,
    `sub_total` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `tax_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `source` ENUM('DIRECT', 'EXTERNAL') NOT NULL DEFAULT 'DIRECT',
    `external_distributor_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `partner_id` INTEGER NULL,
    `presenter_id` INTEGER NULL,
    `is_pay_later` BOOLEAN NOT NULL DEFAULT false,
    `gift_card_applied` BOOLEAN NOT NULL DEFAULT false,
    `gift_card_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `customer_id` INTEGER NULL,
    `receipt_pdf_url` JSON NOT NULL,
    `ticket_pdf_url` JSON NOT NULL,

    UNIQUE INDEX `reservation_order_number_key`(`order_number`),
    INDEX `reservation_created_at_idx`(`created_at`),
    INDEX `reservation_customer_id_idx`(`customer_id`),
    INDEX `reservation_status_expires_at_idx`(`status`, `expires_at`),
    INDEX `reservation_terminal_id_idx`(`terminal_id`),
    INDEX `reservation_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `ticket_class_id` INTEGER NOT NULL,
    `ticket_type_id` INTEGER NOT NULL,
    `is_tax_exclusive` BOOLEAN NOT NULL DEFAULT false,
    `quantity` INTEGER NOT NULL,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `addon_amount` DECIMAL(10, 2) NULL,
    `tax_amount` DECIMAL(10, 2) NULL,
    `total_price` DECIMAL(10, 2) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `date` DATETIME(3) NULL,
    `end_time` DATETIME(3) NULL,
    `start_time` DATETIME(3) NULL,
    `course_days` JSON NOT NULL,
    `course_flexible_start_date` DATETIME(3) NULL,
    `course_session_count` INTEGER NULL,
    `linked_product_id` INTEGER NULL,
    `private_session_config_id` INTEGER NULL,
    `private_session_display_name` VARCHAR(191) NULL,
    `private_session_slots` JSON NULL,
    `seat_slot_key` VARCHAR(256) NOT NULL DEFAULT '',
    `product_type` ENUM('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD') NULL,
    `seat_chart_id` VARCHAR(128) NULL,
    `zone_type` ENUM('SEAT', 'TABLE_SEAT', 'OPEN') NULL,
    `zone_id` VARCHAR(128) NULL,
    `zone_name` VARCHAR(128) NULL,
    `gate_id` VARCHAR(128) NULL,
    `gate_name` VARCHAR(128) NULL,
    `seat_row_name` VARCHAR(32) NOT NULL DEFAULT '',
    `seat_number` VARCHAR(64) NOT NULL DEFAULT '',
    `layout_seat_id` VARCHAR(64) NULL,
    `seat_release_time` DATETIME(3) NULL,
    `seat_status` ENUM('RESERVED', 'HOLD', 'SOLD', 'SWAP', 'REFUND') NULL,
    `swap_from_id` INTEGER NULL,
    `event_organiser_id` JSON NOT NULL,
    `event_organiser_name` JSON NOT NULL,
    `event_pricing_id` INTEGER NULL,

    INDEX `reservation_item_schedule_id_seat_status_idx`(`schedule_id`, `seat_status`),
    INDEX `reservation_item_schedule_id_seat_chart_id_idx`(`schedule_id`, `seat_chart_id`),
    INDEX `reservation_item_layout_seat_id_idx`(`layout_seat_id`),
    INDEX `reservation_item_seat_release_time_idx`(`seat_release_time`),
    INDEX `reservation_item_swap_from_id_idx`(`swap_from_id`),
    INDEX `reservation_item_product_id_idx`(`product_id`),
    INDEX `reservation_item_reservation_id_idx`(`reservation_id`),
    UNIQUE INDEX `reservation_item_reservation_id_schedule_id_product_id_ticke_key`(`reservation_id`, `schedule_id`, `product_id`, `ticket_class_id`, `ticket_type_id`, `seat_slot_key`(191)),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation_item_tax` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `reservation_item_id` INTEGER NOT NULL,
    `tax_type_id` INTEGER NULL,
    `tax_nature` ENUM('PERCENTAGE', 'FIXED') NULL,
    `tax_value` DECIMAL(10, 2) NULL,
    `tax_amount` DECIMAL(10, 2) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `reservation_item_tax_reservation_item_id_tax_type_id_key`(`reservation_item_id`, `tax_type_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation_item_addons` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `reservation_item_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `addon_id` INTEGER NOT NULL,
    `unit_price` DECIMAL(10, 2) NULL,
    `quantity` INTEGER NOT NULL,
    `total_price` DECIMAL(10, 2) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reservation_item_addons_reservation_id_idx`(`reservation_id`),
    INDEX `reservation_item_addons_reservation_item_id_idx`(`reservation_item_id`),
    UNIQUE INDEX `reservation_item_addons_reservation_item_id_addon_id_key`(`reservation_item_id`, `addon_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking_record` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `transaction_id` INTEGER NULL,
    `organization_id` INTEGER NOT NULL,
    `organization_name` VARCHAR(191) NULL,
    `business_unit_id` INTEGER NULL,
    `business_unit_name` VARCHAR(191) NULL,
    `location_id` INTEGER NULL,
    `location_name` VARCHAR(191) NULL,
    `sub_location_id` INTEGER NULL,
    `sub_location_name` VARCHAR(191) NULL,
    `customer_id` INTEGER NULL,
    `customer_name` VARCHAR(191) NULL,
    `customer_email` VARCHAR(191) NULL,
    `customer_phone` VARCHAR(191) NULL,
    `user_id` INTEGER NULL,
    `user_name` VARCHAR(191) NULL,
    `user_email` VARCHAR(191) NULL,
    `user_username` VARCHAR(191) NULL,
    `terminal_id` INTEGER NULL,
    `terminal_name` VARCHAR(191) NULL,
    `terminal_code` VARCHAR(191) NULL,
    `terminal_type` VARCHAR(191) NULL,
    `sub_total` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `tax_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `addon_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `addon_ids` JSON NOT NULL,
    `addon_names` JSON NOT NULL,
    `addon_quantities` JSON NOT NULL,
    `addon_unit_prices` JSON NOT NULL,
    `addon_unit_taxes` JSON NOT NULL,
    `addon_total_prices` JSON NOT NULL,
    `tax_type_ids` JSON NOT NULL,
    `tax_type_names` JSON NOT NULL,
    `tax_natures` JSON NOT NULL,
    `tax_values` JSON NOT NULL,
    `tax_amounts` JSON NOT NULL,
    `payment_mode_id` INTEGER NULL,
    `payment_mode_name` VARCHAR(191) NULL,
    `payment_mode_code` VARCHAR(191) NULL,
    `payment_status` ENUM('INITIATED', 'PAID', 'REFUNDED', 'VOID', 'FAILED') NULL,
    `payment_date` DATETIME(3) NULL,
    `payment_reference_numbers` JSON NOT NULL,
    `payment_amounts` JSON NOT NULL,
    `payment_gateway_names` JSON NOT NULL,
    `payment_gateway_transaction_ids` JSON NOT NULL,
    `currency_id` INTEGER NULL,
    `currency_name` VARCHAR(191) NULL,
    `currency_code` VARCHAR(191) NULL,
    `currency_symbol` VARCHAR(191) NULL,
    `voucher_id` INTEGER NULL,
    `voucher_code` VARCHAR(191) NULL,
    `voucher_name` VARCHAR(191) NULL,
    `voucher_type` VARCHAR(191) NULL,
    `offer_applied` BOOLEAN NOT NULL DEFAULT false,
    `offer_discount_amount` DECIMAL(10, 2) NULL,
    `source` VARCHAR(191) NULL,
    `external_distributor_id` INTEGER NULL,
    `external_distributor_name` VARCHAR(191) NULL,
    `sale_channel_id` INTEGER NULL,
    `sale_channel_name` VARCHAR(191) NULL,
    `sale_channel_code` VARCHAR(191) NULL,
    `price_card_id` INTEGER NULL,
    `price_card_name` VARCHAR(191) NULL,
    `booking_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `booking_created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `booking_updated_at` DATETIME(3) NOT NULL,
    `reservation_expires_at` DATETIME(3) NULL,
    `reservation_hold_count` INTEGER NOT NULL DEFAULT 0,
    `booking_status` ENUM('ACTIVE', 'ON_HOLD', 'EXPIRED', 'CANCELLED', 'CONVERTED') NULL,
    `is_tax_exclusive` BOOLEAN NOT NULL DEFAULT false,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `payment_notes` VARCHAR(191) NULL,
    `product_business_unit_id` INTEGER NULL,
    `product_business_unit_name` VARCHAR(191) NULL,
    `product_category` VARCHAR(191) NULL,
    `product_id` INTEGER NOT NULL,
    `product_location_id` INTEGER NULL,
    `product_location_name` VARCHAR(191) NULL,
    `product_name` VARCHAR(191) NOT NULL,
    `product_sku` VARCHAR(191) NULL,
    `product_sub_location_id` INTEGER NULL,
    `product_sub_location_name` VARCHAR(191) NULL,
    `product_type` VARCHAR(191) NULL,
    `quantity` INTEGER NOT NULL,
    `reservation_item_id` INTEGER NOT NULL,
    `schedule_date` DATETIME(3) NULL,
    `schedule_day` VARCHAR(191) NULL,
    `schedule_end` DATETIME(3) NULL,
    `schedule_id` INTEGER NULL,
    `schedule_start` DATETIME(3) NULL,
    `seat_id` VARCHAR(191) NULL,
    `seat_name` VARCHAR(191) NULL,
    `seat_number` VARCHAR(191) NULL,
    `ticket_class_id` INTEGER NULL,
    `ticket_class_name` VARCHAR(191) NULL,
    `ticket_type_id` INTEGER NULL,
    `ticket_type_name` VARCHAR(191) NULL,
    `total_price` DECIMAL(10, 2) NOT NULL,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `is_redeemed` BOOLEAN NOT NULL DEFAULT false,
    `redeemed_at` DATETIME(3) NULL,
    `zone_name` VARCHAR(191) NULL,
    `gate_name` VARCHAR(191) NULL,
    `partner_id` INTEGER NULL,
    `partner_name` VARCHAR(191) NULL,
    `amount_collectable_from_bank` DECIMAL(10, 2) NULL,
    `bank_id` INTEGER NULL,
    `bank_name` VARCHAR(191) NULL,
    `bin_range_end` VARCHAR(191) NULL,
    `bin_range_id` INTEGER NULL,
    `bin_range_name` VARCHAR(191) NULL,
    `bin_range_start` VARCHAR(191) NULL,
    `card_network_id` INTEGER NULL,
    `card_network_name` VARCHAR(191) NULL,
    `det_status` VARCHAR(191) NULL,
    `det_barcode` VARCHAR(191) NULL,
    `event_organiser_id` JSON NOT NULL,
    `event_organiser_name` JSON NOT NULL,
    `event_thumbnail_url` VARCHAR(191) NULL,
    `event_season_name` VARCHAR(191) NULL,
    `event_series_name` VARCHAR(191) NULL,
    `screen_name` VARCHAR(191) NULL,
    `zone_type` ENUM('SEAT', 'TABLE_SEAT', 'OPEN') NULL,
    `seat_chart_id` VARCHAR(191) NULL,
    `screen_layout_id` VARCHAR(191) NULL,
    `gift_card_applied` BOOLEAN NOT NULL DEFAULT false,
    `gift_card_applied_amounts` JSON NOT NULL,
    `gift_card_ids` JSON NOT NULL,
    `gift_card_numbers` JSON NOT NULL,
    `gift_card_amounts` JSON NOT NULL,
    `gift_card_balances` JSON NOT NULL,

    INDEX `booking_record_reservation_id_idx`(`reservation_id`),
    INDEX `booking_record_transaction_id_idx`(`transaction_id`),
    INDEX `booking_record_organization_id_idx`(`organization_id`),
    INDEX `booking_record_business_unit_id_idx`(`business_unit_id`),
    INDEX `booking_record_location_id_idx`(`location_id`),
    INDEX `booking_record_sub_location_id_idx`(`sub_location_id`),
    INDEX `booking_record_customer_id_idx`(`customer_id`),
    INDEX `booking_record_user_id_idx`(`user_id`),
    INDEX `booking_record_terminal_id_idx`(`terminal_id`),
    INDEX `booking_record_booking_date_idx`(`booking_date`),
    INDEX `booking_record_payment_date_idx`(`payment_date`),
    INDEX `booking_record_booking_status_idx`(`booking_status`),
    INDEX `booking_record_payment_status_idx`(`payment_status`),
    INDEX `booking_record_sale_channel_id_idx`(`sale_channel_id`),
    INDEX `booking_record_voucher_code_idx`(`voucher_code`),
    INDEX `booking_record_booking_created_at_idx`(`booking_created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `print_format_builder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `html_content` LONGTEXT NULL,
    `elements` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `font_family` VARCHAR(191) NULL,
    `format_type` VARCHAR(191) NOT NULL,
    `orientation` VARCHAR(191) NOT NULL DEFAULT 'PORTRAIT',
    `paper_height` INTEGER NOT NULL,
    `paper_size` VARCHAR(191) NOT NULL,
    `paper_width` INTEGER NOT NULL,

    INDEX `print_format_builder_organization_id_idx`(`organization_id`),
    INDEX `print_format_builder_name_idx`(`name`),
    INDEX `print_format_builder_business_unit_id_idx`(`business_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_mode` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_mode_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transaction_master` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NULL,
    `user_id` INTEGER NOT NULL,
    `customer_id` INTEGER NULL,
    `payment_mode_id` INTEGER NOT NULL,
    `terminal_id` INTEGER NULL,
    `payment_status` ENUM('INITIATED', 'PAID', 'REFUNDED', 'VOID', 'FAILED') NOT NULL DEFAULT 'INITIATED',
    `currency_id` INTEGER NULL,
    `sub_total` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `tax_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `payment_date` DATETIME(3) NOT NULL,
    `transaction_number` VARCHAR(191) NULL,
    `payment_notes` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_by` VARCHAR(191) NULL,
    `updated_at` DATETIME(3) NOT NULL,
    `reason` VARCHAR(191) NULL,
    `refunded_amount` DECIMAL(10, 2) NULL,
    `void_datetime` DATETIME(3) NULL,
    `refund_approved_by_user_id` INTEGER NULL,
    `receiver_notes` VARCHAR(191) NULL,
    `sale_notes` VARCHAR(191) NULL,
    `staff_notes` VARCHAR(191) NULL,
    `is_swapped` BOOLEAN NOT NULL DEFAULT false,
    `is_refunded` BOOLEAN NOT NULL DEFAULT false,
    `partner_id` INTEGER NULL,
    `presenter_id` INTEGER NULL,
    `request` JSON NULL,
    `response` JSON NULL,
    `email_sent` BOOLEAN NOT NULL DEFAULT false,
    `pdf_generated` BOOLEAN NOT NULL DEFAULT false,

    INDEX `transaction_master_customer_id_idx`(`customer_id`),
    INDEX `transaction_master_payment_date_idx`(`payment_date`),
    INDEX `transaction_master_payment_status_created_at_idx`(`payment_status`, `created_at`),
    INDEX `transaction_master_reservation_id_idx`(`reservation_id`),
    INDEX `transaction_master_terminal_id_idx`(`terminal_id`),
    INDEX `transaction_master_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transaction_payment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `payment_mode_id` INTEGER NULL,
    `reference_number` VARCHAR(191) NULL,
    `gateway_name` VARCHAR(191) NULL,
    `gateway_transaction_id` VARCHAR(191) NULL,
    `amount` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `currency_id` INTEGER NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'INITIATED',
    `response_code` VARCHAR(191) NULL,
    `response_message` VARCHAR(191) NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `transaction_payment_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_gateway_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `payment_id` INTEGER NULL,
    `request_type` VARCHAR(191) NULL,
    `request_payload` JSON NULL,
    `response_payload` JSON NULL,
    `response_code` VARCHAR(191) NULL,
    `response_message` VARCHAR(191) NULL,
    `status` VARCHAR(191) NULL,
    `logged_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_gateway_log_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ticket` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `sub_location_id` INTEGER NULL,
    `serial_number` VARCHAR(191) NOT NULL,
    `qr_code` VARCHAR(191) NULL,
    `issue_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `valid_from` DATETIME(3) NULL,
    `valid_until` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ISSUED',
    `remarks` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ticket_serial_number_key`(`serial_number`),
    INDEX `ticket_schedule_id_idx`(`schedule_id`),
    INDEX `ticket_transaction_id_idx`(`transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_definition` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NULL,
    `business_unit_id` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `media_type` VARCHAR(191) NOT NULL,
    `visual_id_code` VARCHAR(191) NULL,
    `access_code_start` INTEGER NULL,
    `access_code_end` INTEGER NULL,
    `node_number` INTEGER NULL,
    `company_code` VARCHAR(191) NULL,
    `sequence_start` INTEGER NULL DEFAULT 11,
    `quantity` INTEGER NULL,
    `plu` VARCHAR(191) NULL,
    `serial_prefix` VARCHAR(191) NULL,
    `remarks` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_by` VARCHAR(191) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `media_definition_organization_id_idx`(`organization_id`),
    INDEX `media_definition_business_unit_id_idx`(`business_unit_id`),
    INDEX `media_definition_media_type_idx`(`media_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `access_code` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `media_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `use_type` VARCHAR(191) NOT NULL DEFAULT 'SINGLE',
    `max_uses` INTEGER NULL,
    `used_count` INTEGER NULL DEFAULT 0,
    `reentry_allowed` BOOLEAN NOT NULL DEFAULT false,
    `valid_from` DATETIME(3) NULL,
    `valid_until` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `associated_ticket` VARCHAR(191) NULL,
    `ticket_id` INTEGER NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `access_code_code_key`(`code`),
    INDEX `access_code_code_idx`(`code`),
    INDEX `access_code_media_id_idx`(`media_id`),
    INDEX `access_code_status_idx`(`status`),
    INDEX `access_code_ticket_id_idx`(`ticket_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `access_calendar` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `access_code_id` INTEGER NOT NULL,
    `event_rule_id` INTEGER NULL,
    `valid_from_date` DATETIME(3) NULL,
    `valid_until_date` DATETIME(3) NULL,
    `days_of_week` JSON NULL,
    `daily_from_time` VARCHAR(191) NULL,
    `daily_thru_time` VARCHAR(191) NULL,
    `relative_to_event` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_rule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `event_id` VARCHAR(191) NULL,
    `valid_hours_before` INTEGER NULL,
    `valid_hours_after` INTEGER NULL,
    `applicable_days` JSON NULL,
    `notes` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `terminal` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sub_location_id` INTEGER NULL,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `ip_address` VARCHAR(191) NULL,
    `mac_address` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `business_unit_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `user_id` INTEGER NULL,
    `terminal_type` ENUM('POS', 'KIOSK') NOT NULL,
    `status` ENUM('PENDING', 'REJECTED', 'APPROVED') NOT NULL DEFAULT 'PENDING',
    `device_name` VARCHAR(191) NULL,
    `device_os` VARCHAR(191) NULL,
    `device_os_version` VARCHAR(191) NULL,
    `hardware_id` VARCHAR(191) NULL,
    `is_alive_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `product_types` JSON NOT NULL,

    UNIQUE INDEX `terminal_code_key`(`code`),
    INDEX `terminal_business_unit_id_is_deleted_idx`(`business_unit_id`, `is_deleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `terminal_device` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `terminal_id` INTEGER NOT NULL,
    `device_id` INTEGER NOT NULL,
    `device_code` VARCHAR(191) NOT NULL,
    `serial_number` VARCHAR(191) NULL,
    `ip_address` VARCHAR(191) NULL,
    `mac_address` VARCHAR(191) NULL,
    `firmware_version` VARCHAR(191) NULL,
    `driver_version` VARCHAR(191) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'FAULTY', 'RETIRED') NOT NULL DEFAULT 'ACTIVE',
    `installation_date` DATETIME(3) NULL,
    `purchase_date` DATETIME(3) NULL,
    `warranty_expiry` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `terminal_device_device_code_key`(`device_code`),
    UNIQUE INDEX `terminal_device_serial_number_key`(`serial_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `terminal_commands` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `terminal_id` INTEGER NOT NULL,
    `command_type` ENUM('SHOW_LABEL', 'HIDE_LABEL', 'SHOW_DEBUG_INFO', 'HIDE_DEBUG_INFO', 'REBOOT', 'RELOAD', 'SHUTDOWN', 'SCREENSHOT', 'CLEAR_CACHE', 'REFRESH_DEVICE_LIST') NOT NULL,
    `command_payload` JSON NULL,
    `status` ENUM('PENDING', 'SUCCESS', 'FAILED', 'TIMEOUT', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `logged_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `device` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `connection_type` ENUM('USB', 'SERIAL', 'ETHERNET', 'BLUETOOTH', 'WIFI', 'RJ11', 'RJ12') NOT NULL,
    `description` LONGTEXT NULL,
    `device_category` ENUM('PRINTER', 'SCANNER') NOT NULL,
    `device_type` ENUM('RECEIPT_PRINTER', 'BARCODE_SCANNER', 'QR_SCANNER', 'RFID_READER', 'MSR_READER', 'TICKET_PRINTER') NOT NULL,
    `is_portable` BOOLEAN NOT NULL DEFAULT false,
    `manufacturer` VARCHAR(191) NOT NULL,
    `model` VARCHAR(191) NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `specifications` JSON NULL,
    `sdk` ENUM('EPSON_TM', 'STAR') NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `print_template` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `template_type` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `device_type` VARCHAR(191) NOT NULL,
    `printer_device_id` VARCHAR(191) NULL,
    `paper_size` VARCHAR(191) NULL,
    `orientation` VARCHAR(191) NULL,
    `design_json` JSON NULL,
    `preview_image` VARCHAR(191) NULL,
    `created_by` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `print_layout_element` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `template_id` INTEGER NOT NULL,
    `element_type` VARCHAR(191) NOT NULL,
    `x_position` DOUBLE NULL,
    `y_position` DOUBLE NULL,
    `width` DOUBLE NULL,
    `height` DOUBLE NULL,
    `font_size` INTEGER NULL,
    `alignment` VARCHAR(191) NULL,
    `binding_field` VARCHAR(191) NULL,
    `format_rule` VARCHAR(191) NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `print_job` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NULL,
    `ticket_id` INTEGER NULL,
    `printer_device_id` INTEGER NULL,
    `template_id` INTEGER NULL,
    `terminal_id` INTEGER NULL,
    `document_type` VARCHAR(191) NOT NULL,
    `copies` INTEGER NOT NULL DEFAULT 1,
    `status` VARCHAR(191) NOT NULL DEFAULT 'QUEUED',
    `printed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `error_message` VARCHAR(191) NULL,
    `payload_snapshot` JSON NULL,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `barcode_scan_link` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `barcode_value` VARCHAR(191) NOT NULL,
    `ticket_id` INTEGER NULL,
    `transaction_id` INTEGER NULL,
    `scanned_device` VARCHAR(191) NULL,
    `scanned_by` VARCHAR(191) NULL,
    `scanned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `status` VARCHAR(191) NOT NULL DEFAULT 'LINKED',

    UNIQUE INDEX `barcode_scan_link_barcode_value_key`(`barcode_value`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sale_channel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sale_channel_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `distributor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NULL,
    `contact_name` VARCHAR(191) NULL,
    `contact_email` VARCHAR(191) NULL,
    `contact_phone` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `organization_id` INTEGER NULL,
    `contact_phone_country_code` VARCHAR(191) NULL,
    `api_secret` VARCHAR(191) NULL,
    `det_seller_code` VARCHAR(191) NULL,
    `start_date` DATETIME(3) NULL,
    `end_date` DATETIME(3) NULL,
    `settings_json` JSON NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `distributor_business_unit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `distributor_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `distributor_business_unit_distributor_id_idx`(`distributor_id`),
    INDEX `distributor_business_unit_business_unit_id_idx`(`business_unit_id`),
    INDEX `distributor_business_unit_distributor_id_business_unit_id_idx`(`distributor_id`, `business_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `distributor_products` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `distributor_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `distributor_products_distributor_id_idx`(`distributor_id`),
    INDEX `distributor_products_product_id_idx`(`product_id`),
    INDEX `distributor_products_distributor_id_product_id_idx`(`distributor_id`, `product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `logo_url` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_bin_ranges` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `bank_id` INTEGER NOT NULL,
    `bin_start` VARCHAR(191) NOT NULL,
    `bin_end` VARCHAR(191) NULL,
    `card_type` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `name` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `card_networks` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `logo_url` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `card_networks_name_key`(`name`),
    UNIQUE INDEX `card_networks_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_card_networks` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `bank_id` INTEGER NOT NULL,
    `card_network_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_type` ENUM('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD') NOT NULL DEFAULT 'SINGLE',
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `voucher_type` ENUM('AMOUNT', 'BXGY', 'BANK_OFFER') NOT NULL,
    `voucher_status` ENUM('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED') NOT NULL DEFAULT 'DRAFT',
    `valid_from` DATETIME(3) NOT NULL,
    `valid_until` DATETIME(3) NOT NULL,
    `time_start` DATETIME(3) NULL,
    `time_end` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `business_unit_id` INTEGER NULL,
    `value_type` ENUM('FIXED_AMOUNT', 'PERCENTAGE') NULL,
    `bxgy_type` ENUM('AMOUNT', 'QUANTITY') NULL,
    `buy_quantity` INTEGER NULL,
    `get_quantity` INTEGER NULL,
    `value` DECIMAL(10, 2) NULL,
    `max_discount_amount` DECIMAL(10, 2) NULL,
    `min_transaction_amount` DECIMAL(10, 2) NULL,
    `min_cart_items` INTEGER NULL,
    `max_redemptions` INTEGER NULL,
    `max_redemptions_per_user` INTEGER NULL,
    `max_redemptions_per_day` INTEGER NULL,
    `max_redemptions_per_week` INTEGER NULL,
    `max_redemptions_per_month` INTEGER NULL,
    `max_redemptions_per_year` INTEGER NULL,
    `blackout_dates` JSON NOT NULL,
    `valid_days` JSON NOT NULL,
    `is_price_card_based` BOOLEAN NOT NULL DEFAULT false,

    INDEX `voucher_code_idx`(`code`),
    INDEX `voucher_is_deleted_voucher_status_idx`(`is_deleted`, `voucher_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_schedule_usage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `max_redemptions` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `voucher_schedule_usage_voucher_id_idx`(`voucher_id`),
    INDEX `voucher_schedule_usage_product_id_idx`(`product_id`),
    INDEX `voucher_schedule_usage_schedule_id_idx`(`schedule_id`),
    UNIQUE INDEX `voucher_schedule_usage_voucher_id_schedule_id_key`(`voucher_id`, `schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_applicability_scope` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `organization_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `sale_channel_id` INTEGER NULL,
    `product_id` INTEGER NULL,
    `ticket_type_id` INTEGER NULL,
    `ticket_class_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `price_card_id` INTEGER NULL,

    INDEX `voucher_applicability_scope_product_id_idx`(`product_id`),
    INDEX `voucher_applicability_scope_voucher_id_idx`(`voucher_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_bank_offer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `bank_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_bank_offer_bin_range` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_bank_offer_id` INTEGER NOT NULL,
    `bin_range_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `voucher_bank_offer_bin_range_voucher_bank_offer_id_idx`(`voucher_bank_offer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_bank_offer_card_network` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_bank_offer_id` INTEGER NOT NULL,
    `card_network_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_sponsors` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `logo_url` VARCHAR(191) NULL,
    `contact_person` VARCHAR(191) NULL,
    `contact_number` VARCHAR(191) NULL,
    `contact_email` VARCHAR(191) NULL,
    `type` VARCHAR(191) NULL,
    `sponsor_contribution` DECIMAL(65, 30) NULL,
    `invoice_number` VARCHAR(191) NULL,
    `remarks` VARCHAR(191) NULL,
    `terms_conditions` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_redemption` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `sale_channel_id` INTEGER NOT NULL,
    `transaction_id` VARCHAR(191) NULL,
    `customer_id` INTEGER NULL,
    `phone_number` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `redeemed_amount` DECIMAL(65, 30) NULL,
    `redeemed_quantity` INTEGER NULL,
    `status` ENUM('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED', 'REDEEMED') NOT NULL,
    `failure_reason` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `voucher_redemption_customer_id_idx`(`customer_id`),
    INDEX `voucher_redemption_voucher_id_created_at_idx`(`voucher_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_audit_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `action` ENUM('CREATED', 'UPDATED', 'ACTIVATED', 'INACTIVATED', 'SUSPENDED', 'EXPIRED', 'REDEEMED', 'CANCELLED') NOT NULL,
    `before` JSON NULL,
    `after` JSON NULL,
    `changed_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `voucher_audit_log_voucher_id_created_at_idx`(`voucher_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_notification` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `send_email` BOOLEAN NOT NULL DEFAULT false,
    `send_sms` BOOLEAN NOT NULL DEFAULT false,
    `email_template_id` VARCHAR(191) NULL,
    `sms_template_id` VARCHAR(191) NULL,
    `schedule_at` DATETIME(3) NULL,
    `status` ENUM('PENDING', 'SCHEDULED', 'PARTIALLY_SENT', 'COMPLETED', 'FAILED') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_notification_recipients` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_id` INTEGER NOT NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `customer_id` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `offers_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `voucher_id` INTEGER NOT NULL,
    `product_id` INTEGER NULL,
    `customer_name` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `pos_user_id` INTEGER NOT NULL,
    `pos_user_name` VARCHAR(191) NULL,
    `offer_code` VARCHAR(191) NOT NULL,
    `offer_name` VARCHAR(191) NOT NULL,
    `value_type` VARCHAR(191) NULL,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `booking_status` ENUM('LOCKED', 'APPLIED', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'LOCKED',
    `metadata` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `offers_log_reservation_id_idx`(`reservation_id`),
    INDEX `offers_log_voucher_id_idx`(`voucher_id`),
    INDEX `offers_log_booking_status_idx`(`booking_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` VARCHAR(191) NULL,
    `business_unit_id` VARCHAR(191) NULL,
    `to_email` VARCHAR(191) NOT NULL,
    `to_name` VARCHAR(191) NULL,
    `subject` VARCHAR(191) NOT NULL,
    `body_html` VARCHAR(191) NULL,
    `body_text` VARCHAR(191) NULL,
    `from_email` VARCHAR(191) NULL,
    `from_name` VARCHAR(191) NULL,
    `reply_to` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `provider` VARCHAR(191) NULL,
    `provider_message_id` VARCHAR(191) NULL,
    `error_message` VARCHAR(191) NULL,
    `sent_at` DATETIME(3) NULL,
    `opened_at` DATETIME(3) NULL,
    `clicked_at` DATETIME(3) NULL,
    `bounced_at` DATETIME(3) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `email_log_to_email_idx`(`to_email`),
    INDEX `email_log_status_idx`(`status`),
    INDEX `email_log_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sms_log` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` VARCHAR(191) NULL,
    `business_unit_id` VARCHAR(191) NULL,
    `to_phone` VARCHAR(191) NOT NULL,
    `to_name` VARCHAR(191) NULL,
    `message` VARCHAR(191) NOT NULL,
    `from_phone` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `provider` VARCHAR(191) NULL,
    `provider_message_id` VARCHAR(191) NULL,
    `error_message` VARCHAR(191) NULL,
    `sent_at` DATETIME(3) NULL,
    `delivered_at` DATETIME(3) NULL,
    `failed_at` DATETIME(3) NULL,
    `meta` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `sms_log_to_phone_idx`(`to_phone`),
    INDEX `sms_log_status_idx`(`status`),
    INDEX `sms_log_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `platform` ENUM('ANDROID', 'WINDOWS') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app_version` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `app_id` INTEGER NOT NULL,
    `version_name` VARCHAR(191) NOT NULL,
    `version_code` INTEGER NOT NULL,
    `build_number` INTEGER NULL,
    `min_sdk` INTEGER NULL,
    `target_sdk` INTEGER NULL,
    `file_url` VARCHAR(191) NOT NULL,
    `file_size_mb` DOUBLE NOT NULL,
    `release_type` ENUM('INTERNAL', 'BETA', 'STAGING', 'PRODUCTION') NOT NULL,
    `release_notes` VARCHAR(191) NULL,
    `is_force_update` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `uploaded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `app_version_app_id_is_active_idx`(`app_id`, `is_active`),
    UNIQUE INDEX `app_version_app_id_version_code_key`(`app_id`, `version_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pos_session` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `business_unit_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `start_time` DATETIME(3) NOT NULL,
    `end_time` DATETIME(3) NULL,
    `opening_balance_total` DECIMAL(10, 2) NULL,
    `closing_balance_total` DECIMAL(10, 2) NULL,
    `system_calculated_total` DECIMAL(10, 2) NULL,
    `total_difference` DECIMAL(10, 2) NULL,
    `total_difference_reason` VARCHAR(191) NULL,
    `session_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `terminal_id` INTEGER NULL,

    INDEX `pos_session_business_unit_id_session_date_idx`(`business_unit_id`, `session_date`),
    INDEX `pos_session_terminal_id_idx`(`terminal_id`),
    INDEX `pos_session_user_id_session_date_idx`(`user_id`, `session_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pos_session_balance` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `balance_type` ENUM('OPENING', 'CLOSING') NOT NULL,
    `pos_session_id` INTEGER NOT NULL,
    `denomination_value` DECIMAL(10, 2) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `total_amount` DECIMAL(10, 2) NULL,
    `currency_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `pos_session_balance_pos_session_id_idx`(`pos_session_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_series` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `short_description` VARCHAR(191) NULL,
    `description` LONGTEXT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `thumbnail_url` VARCHAR(191) NULL,
    `business_unit_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `event_series_business_unit_id_is_deleted_created_at_idx`(`business_unit_id`, `is_deleted`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_config` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `start_datetime` DATETIME(3) NULL,
    `end_datetime` DATETIME(3) NULL,
    `price_card_id` INTEGER NULL,
    `layout_id` INTEGER NULL,
    `schedule_id` INTEGER NULL,
    `det_performance_code` VARCHAR(191) NULL,
    `det_datetime_verification_status` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `description` LONGTEXT NULL,
    `name` VARCHAR(191) NULL,
    `screen_id` INTEGER NULL,
    `is_seat_booking_enabled` BOOLEAN NOT NULL DEFAULT false,
    `registration_end_date` DATETIME(3) NULL,
    `registration_start_date` DATETIME(3) NULL,

    INDEX `event_config_product_id_idx`(`product_id`),
    INDEX `event_config_price_card_id_idx`(`price_card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cast_and_crew` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `image_url` VARCHAR(191) NULL,
    `type` ENUM('SPONSORS', 'ORGANIZERS', 'PARTNERS', 'CAST', 'CREW') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `cast_and_crew_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_cast_and_crew` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `cast_and_crew_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `stage_name` VARCHAR(191) NULL,
    `sort_order` INTEGER NOT NULL,

    INDEX `event_cast_and_crew_product_id_idx`(`product_id`),
    INDEX `event_cast_and_crew_cast_and_crew_id_idx`(`cast_and_crew_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_timeline` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `duration` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `event_timeline_product_id_idx`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_gallery` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `image_url` VARCHAR(191) NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `event_gallery_product_id_idx`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_partner` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `image_url` VARCHAR(191) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_presenter` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `image_url` VARCHAR(191) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NULL,
    `det_performance_code` VARCHAR(191) NULL,
    `create_token` BOOLEAN NOT NULL DEFAULT false,
    `create_customer` BOOLEAN NOT NULL DEFAULT false,
    `create_cart` BOOLEAN NOT NULL DEFAULT false,
    `cart_id` VARCHAR(191) NULL,
    `purchase_cart` BOOLEAN NOT NULL DEFAULT false,
    `order_id` VARCHAR(191) NULL,
    `error_message` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_venue` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `venue_code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_event` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `performance_code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `image_url` VARCHAR(191) NULL,
    `start_date` DATETIME(3) NOT NULL,
    `end_date` DATETIME(3) NOT NULL,
    `web_sale_start_date` DATETIME(3) NOT NULL,
    `web_sale_end_date` DATETIME(3) NOT NULL,
    `show_code` VARCHAR(191) NOT NULL,
    `venue_code` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `det_event_product_id_idx`(`product_id`),
    INDEX `det_event_schedule_id_idx`(`schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_event_performance` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_id` INTEGER NOT NULL,
    `performance_json` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_event_category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `det_category_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `ticket_class_id` INTEGER NULL,
    `max_qty_per_transaction` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_event_section` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `det_section_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `det_price_category_id` INTEGER NOT NULL,
    `capacity` INTEGER NOT NULL DEFAULT 0,
    `comps` INTEGER NOT NULL DEFAULT 0,
    `holds` INTEGER NOT NULL DEFAULT 0,
    `is_ga` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_event_price_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `det_price_type_id` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NULL,
    `admit_count` INTEGER NOT NULL DEFAULT 0,
    `concession_count` INTEGER NOT NULL DEFAULT 0,
    `comp` INTEGER NOT NULL DEFAULT 0,
    `hold` INTEGER NOT NULL DEFAULT 0,
    `offer_code` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `is_package` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `price_card_id` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `det_event_ticket_price` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `event_id` INTEGER NOT NULL,
    `schedule_id` INTEGER NOT NULL,
    `det_ticket_price_id` INTEGER NOT NULL,
    `price_tag` VARCHAR(191) NULL,
    `index_number` INTEGER NOT NULL DEFAULT 0,
    `sheet_id` INTEGER NOT NULL DEFAULT 0,
    `sheet_name` VARCHAR(191) NULL,
    `category_id` INTEGER NOT NULL,
    `category_code` INTEGER NULL,
    `type_id` INTEGER NOT NULL,
    `type_code` VARCHAR(191) NULL,
    `fee_id` VARCHAR(191) NULL,
    `fee_code` VARCHAR(191) NULL,
    `face_value` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `price` DECIMAL(65, 30) NOT NULL,
    `face_value_gst` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `gst` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `gst_rate` DECIMAL(65, 30) NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_card` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `card_number` VARCHAR(64) NOT NULL,
    `card_type` VARCHAR(64) NOT NULL DEFAULT 'standard',
    `business_unit_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `sub_location_id` INTEGER NULL,
    `holder_name` VARCHAR(255) NULL,
    `holder_email` VARCHAR(255) NULL,
    `holder_phone` VARCHAR(64) NULL,
    `holder_age` INTEGER NULL,
    `balance` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `total_recharged` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `total_spent` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `status` VARCHAR(64) NOT NULL DEFAULT 'active',
    `issued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `issued_by` INTEGER NULL,
    `expires_at` DATETIME(3) NULL,
    `last_used_at` DATETIME(3) NULL,
    `last_recharged_at` DATETIME(3) NULL,
    `card_serial` VARCHAR(128) NULL,
    `rfid_tag` VARCHAR(128) NULL,
    `barcode` VARCHAR(128) NULL,
    `auto_recharge` BOOLEAN NOT NULL DEFAULT false,
    `auto_recharge_amount` DECIMAL(12, 2) NULL,
    `auto_recharge_threshold` DECIMAL(12, 2) NULL,
    `notes` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `pin_code` VARCHAR(4) NOT NULL DEFAULT '0000',

    UNIQUE INDEX `cash_card_card_number_key`(`card_number`),
    INDEX `cash_card_business_unit_id_idx`(`business_unit_id`),
    INDEX `cash_card_location_id_idx`(`location_id`),
    INDEX `cash_card_sub_location_id_idx`(`sub_location_id`),
    INDEX `cash_card_issued_by_idx`(`issued_by`),
    INDEX `cash_card_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_card_config` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `cash_card_id` INTEGER NULL,
    `validity_days` INTEGER NULL,
    `terms_and_conditions` VARCHAR(191) NULL,
    `max_cards_per_transaction` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cash_card_config_product_id_key`(`product_id`),
    INDEX `cash_card_config_cash_card_id_idx`(`cash_card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_card_transaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cash_card_id` INTEGER NOT NULL,
    `transaction_type` ENUM('ISSUE', 'RECHARGE', 'SWIPE', 'REFUND', 'ADJUSTMENT', 'DEBIT') NOT NULL,
    `status` ENUM('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `amount` DECIMAL(12, 2) NOT NULL,
    `balance_before` DECIMAL(12, 2) NOT NULL,
    `balance_after` DECIMAL(12, 2) NOT NULL,
    `transaction_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `payment_method` VARCHAR(128) NULL,
    `payment_reference` VARCHAR(255) NULL,
    `payment_mode_id` INTEGER NULL,
    `customer_name` VARCHAR(255) NULL,
    `customer_email` VARCHAR(255) NULL,
    `customer_phone` VARCHAR(64) NULL,
    `vending_machine_id` INTEGER NULL,
    `play_session_id` INTEGER NULL,
    `description` LONGTEXT NULL,
    `notes` VARCHAR(191) NULL,
    `processed_by` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `transaction_id` INTEGER NULL,
    `reservation_id` INTEGER NULL,

    INDEX `cash_card_transaction_cash_card_id_idx`(`cash_card_id`),
    INDEX `cash_card_transaction_reservation_id_idx`(`reservation_id`),
    INDEX `cash_card_transaction_transaction_type_idx`(`transaction_type`),
    INDEX `cash_card_transaction_status_idx`(`status`),
    INDEX `cash_card_transaction_transaction_date_idx`(`transaction_date`),
    INDEX `cash_card_transaction_payment_mode_id_idx`(`payment_mode_id`),
    INDEX `cash_card_transaction_vending_machine_id_idx`(`vending_machine_id`),
    INDEX `cash_card_transaction_play_session_id_idx`(`play_session_id`),
    INDEX `cash_card_transaction_processed_by_idx`(`processed_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `content_template` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(128) NOT NULL,
    `content_body` TEXT NOT NULL,
    `image_url` VARCHAR(255) NULL,
    `content_type` ENUM('EVENT_TERMS_CONDITIONS', 'EVENT_DRESS_CODE') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_season` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(128) NOT NULL,
    `slug` VARCHAR(128) NOT NULL,
    `description` LONGTEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_business_unitTovoucher` (
    `A` INTEGER NOT NULL,
    `B` INTEGER NOT NULL,

    UNIQUE INDEX `_business_unitTovoucher_AB_unique`(`A`, `B`),
    INDEX `_business_unitTovoucher_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_attribute_valueToproduct` (
    `A` INTEGER NOT NULL,
    `B` INTEGER NOT NULL,

    UNIQUE INDEX `_attribute_valueToproduct_AB_unique`(`A`, `B`),
    INDEX `_attribute_valueToproduct_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `fnb_food_category` ADD CONSTRAINT `fnb_food_category_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `fnb_food_category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_category_content` ADD CONSTRAINT `fnb_category_content_food_category_id_fkey` FOREIGN KEY (`food_category_id`) REFERENCES `fnb_food_category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_item` ADD CONSTRAINT `fnb_item_food_category_id_fkey` FOREIGN KEY (`food_category_id`) REFERENCES `fnb_food_category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_item` ADD CONSTRAINT `fnb_item_recipe_id_fkey` FOREIGN KEY (`recipe_id`) REFERENCES `fnb_recipe`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_item_content` ADD CONSTRAINT `fnb_item_content_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_customization_mapping` ADD CONSTRAINT `fnb_customization_mapping_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_customization_mapping` ADD CONSTRAINT `fnb_customization_mapping_customization_id_fkey` FOREIGN KEY (`customization_id`) REFERENCES `fnb_customization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_combo_mapping` ADD CONSTRAINT `fnb_combo_mapping_parent_item_id_fkey` FOREIGN KEY (`parent_item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_combo_mapping` ADD CONSTRAINT `fnb_combo_mapping_child_item_id_fkey` FOREIGN KEY (`child_item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_unit_conversion` ADD CONSTRAINT `fnb_unit_conversion_from_uom_id_fkey` FOREIGN KEY (`from_uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_unit_conversion` ADD CONSTRAINT `fnb_unit_conversion_to_uom_id_fkey` FOREIGN KEY (`to_uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_raw_material` ADD CONSTRAINT `fnb_raw_material_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `fnb_raw_material_category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_raw_material` ADD CONSTRAINT `fnb_raw_material_default_uom_id_fkey` FOREIGN KEY (`default_uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_raw_material_vendor` ADD CONSTRAINT `fnb_raw_material_vendor_raw_material_id_fkey` FOREIGN KEY (`raw_material_id`) REFERENCES `fnb_raw_material`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_raw_material_vendor` ADD CONSTRAINT `fnb_raw_material_vendor_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `fnb_vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_vendor_rate` ADD CONSTRAINT `fnb_vendor_rate_raw_material_vendor_id_fkey` FOREIGN KEY (`raw_material_vendor_id`) REFERENCES `fnb_raw_material_vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_vendor_rate` ADD CONSTRAINT `fnb_vendor_rate_uom_id_fkey` FOREIGN KEY (`uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_recipe_item` ADD CONSTRAINT `fnb_recipe_item_recipe_id_fkey` FOREIGN KEY (`recipe_id`) REFERENCES `fnb_recipe`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_recipe_item` ADD CONSTRAINT `fnb_recipe_item_raw_material_id_fkey` FOREIGN KEY (`raw_material_id`) REFERENCES `fnb_raw_material`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_recipe_item` ADD CONSTRAINT `fnb_recipe_item_uom_id_fkey` FOREIGN KEY (`uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_modifier_mapping` ADD CONSTRAINT `fnb_modifier_mapping_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_modifier_mapping` ADD CONSTRAINT `fnb_modifier_mapping_modifier_category_id_fkey` FOREIGN KEY (`modifier_category_id`) REFERENCES `fnb_modifier_category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_modifier_alternate_item_mapping` ADD CONSTRAINT `fnb_modifier_alternate_item_mapping_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_modifier_alternate_item_mapping` ADD CONSTRAINT `fnb_modifier_alternate_item_mapping_alt_item_id_fkey` FOREIGN KEY (`alt_item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_item_cost_price` ADD CONSTRAINT `fnb_item_cost_price_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_rate_card_split` ADD CONSTRAINT `fnb_rate_card_split_rate_card_id_fkey` FOREIGN KEY (`rate_card_id`) REFERENCES `fnb_rate_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_price` ADD CONSTRAINT `fnb_price_rate_card_id_fkey` FOREIGN KEY (`rate_card_id`) REFERENCES `fnb_rate_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_price` ADD CONSTRAINT `fnb_price_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_price_addition_setting` ADD CONSTRAINT `fnb_price_addition_setting_price_id_fkey` FOREIGN KEY (`price_id`) REFERENCES `fnb_price`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_purchase_order` ADD CONSTRAINT `fnb_purchase_order_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `fnb_vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_purchase_order_item` ADD CONSTRAINT `fnb_purchase_order_item_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `fnb_purchase_order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_purchase_order_item` ADD CONSTRAINT `fnb_purchase_order_item_raw_material_id_fkey` FOREIGN KEY (`raw_material_id`) REFERENCES `fnb_raw_material`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_purchase_order_item` ADD CONSTRAINT `fnb_purchase_order_item_uom_id_fkey` FOREIGN KEY (`uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_purchase_order_item` ADD CONSTRAINT `fnb_purchase_order_item_vendor_rate_id_fkey` FOREIGN KEY (`vendor_rate_id`) REFERENCES `fnb_vendor_rate`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_purchase_order_history` ADD CONSTRAINT `fnb_purchase_order_history_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `fnb_purchase_order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_invoice` ADD CONSTRAINT `fnb_invoice_vendor_id_fkey` FOREIGN KEY (`vendor_id`) REFERENCES `fnb_vendor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_invoice_item` ADD CONSTRAINT `fnb_invoice_item_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `fnb_invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock_in` ADD CONSTRAINT `fnb_stock_in_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `fnb_purchase_order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock_in` ADD CONSTRAINT `fnb_stock_in_raw_material_id_fkey` FOREIGN KEY (`raw_material_id`) REFERENCES `fnb_raw_material`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock_in` ADD CONSTRAINT `fnb_stock_in_uom_id_fkey` FOREIGN KEY (`uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock` ADD CONSTRAINT `fnb_stock_store_id_fkey` FOREIGN KEY (`store_id`) REFERENCES `fnb_store_management`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock` ADD CONSTRAINT `fnb_stock_raw_material_id_fkey` FOREIGN KEY (`raw_material_id`) REFERENCES `fnb_raw_material`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock` ADD CONSTRAINT `fnb_stock_uom_id_fkey` FOREIGN KEY (`uom_id`) REFERENCES `fnb_unit_of_measurement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_stock_deduction_log` ADD CONSTRAINT `fnb_stock_deduction_log_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `fnb_transaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_sub_transaction` ADD CONSTRAINT `fnb_sub_transaction_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `fnb_transaction`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_sub_transaction` ADD CONSTRAINT `fnb_sub_transaction_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `fnb_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_transaction_split` ADD CONSTRAINT `fnb_transaction_split_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `fnb_transaction`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_reservation` ADD CONSTRAINT `fnb_reservation_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `fnb_transaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_customization_transaction` ADD CONSTRAINT `fnb_customization_transaction_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `fnb_transaction`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_customization_transaction` ADD CONSTRAINT `fnb_customization_transaction_customization_id_fkey` FOREIGN KEY (`customization_id`) REFERENCES `fnb_customization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_item_wastage_log` ADD CONSTRAINT `fnb_item_wastage_log_wastage_id_fkey` FOREIGN KEY (`wastage_id`) REFERENCES `fnb_wastage`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fnb_wastage_stock` ADD CONSTRAINT `fnb_wastage_stock_wastage_id_fkey` FOREIGN KEY (`wastage_id`) REFERENCES `fnb_wastage`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `country` ADD CONSTRAINT `country_currency_id_fkey` FOREIGN KEY (`currency_id`) REFERENCES `currency`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `country_denomination` ADD CONSTRAINT `country_denomination_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `city` ADD CONSTRAINT `city_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `genders` ADD CONSTRAINT `genders_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `language_translations` ADD CONSTRAINT `language_translations_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_tags` ADD CONSTRAINT `support_ticket_tags_support_ticket_id_fkey` FOREIGN KEY (`support_ticket_id`) REFERENCES `support_tickets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_comments` ADD CONSTRAINT `support_ticket_comments_support_ticket_id_fkey` FOREIGN KEY (`support_ticket_id`) REFERENCES `support_tickets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_comments` ADD CONSTRAINT `support_ticket_comments_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_attachments` ADD CONSTRAINT `support_ticket_attachments_support_ticket_id_fkey` FOREIGN KEY (`support_ticket_id`) REFERENCES `support_tickets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_assignments` ADD CONSTRAINT `support_ticket_assignments_assigned_by_fkey` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_assignments` ADD CONSTRAINT `support_ticket_assignments_assigned_user_id_fkey` FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_assignments` ADD CONSTRAINT `support_ticket_assignments_support_ticket_id_fkey` FOREIGN KEY (`support_ticket_id`) REFERENCES `support_tickets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket_assignments` ADD CONSTRAINT `support_ticket_assignments_usersId_fkey` FOREIGN KEY (`usersId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_member` ADD CONSTRAINT `loyalty_member_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_member` ADD CONSTRAINT `loyalty_member_tier_id_fkey` FOREIGN KEY (`tier_id`) REFERENCES `loyalty_tier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_earn_rule` ADD CONSTRAINT `loyalty_earn_rule_tier_id_fkey` FOREIGN KEY (`tier_id`) REFERENCES `loyalty_tier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_redemption_rule` ADD CONSTRAINT `loyalty_redemption_rule_tier_id_fkey` FOREIGN KEY (`tier_id`) REFERENCES `loyalty_tier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_point_ledger` ADD CONSTRAINT `loyalty_point_ledger_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `loyalty_member`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_point_ledger` ADD CONSTRAINT `loyalty_point_ledger_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_earn_rule_audit_log` ADD CONSTRAINT `loyalty_earn_rule_audit_log_rule_id_fkey` FOREIGN KEY (`rule_id`) REFERENCES `loyalty_earn_rule`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_redemption_rule_audit_log` ADD CONSTRAINT `loyalty_redemption_rule_audit_log_rule_id_fkey` FOREIGN KEY (`rule_id`) REFERENCES `loyalty_redemption_rule`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_manual_adjustment` ADD CONSTRAINT `loyalty_manual_adjustment_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_manual_adjustment` ADD CONSTRAINT `loyalty_manual_adjustment_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `loyalty_member`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_expertise_mapper` ADD CONSTRAINT `user_expertise_mapper_expertise_id_fkey` FOREIGN KEY (`expertise_id`) REFERENCES `expertise`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_expertise_mapper` ADD CONSTRAINT `user_expertise_mapper_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organization` ADD CONSTRAINT `organization_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `city`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organization` ADD CONSTRAINT `organization_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organization` ADD CONSTRAINT `organization_currency_id_fkey` FOREIGN KEY (`currency_id`) REFERENCES `currency`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organization` ADD CONSTRAINT `organization_timezone_id_fkey` FOREIGN KEY (`timezone_id`) REFERENCES `timezone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `timezone` ADD CONSTRAINT `timezone_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `designation` ADD CONSTRAINT `designation_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employment_type` ADD CONSTRAINT `employment_type_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_currency_id_fkey` FOREIGN KEY (`currency_id`) REFERENCES `currency`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `token` ADD CONSTRAINT `token_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `emaar_pass_auth` ADD CONSTRAINT `emaar_pass_auth_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_designation_id_fkey` FOREIGN KEY (`designation_id`) REFERENCES `designation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_employment_typeId_fkey` FOREIGN KEY (`employment_typeId`) REFERENCES `employment_type`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_gender_id_fkey` FOREIGN KEY (`gender_id`) REFERENCES `genders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `instructor_skills` ADD CONSTRAINT `instructor_skills_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `instructor_education` ADD CONSTRAINT `instructor_education_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `instructor_certifications` ADD CONSTRAINT `instructor_certifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `instructor_work_experience` ADD CONSTRAINT `instructor_work_experience_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_reset_token` ADD CONSTRAINT `password_reset_token_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_business_unit_map` ADD CONSTRAINT `user_business_unit_map_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_business_unit_map` ADD CONSTRAINT `user_business_unit_map_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_business_unit_map` ADD CONSTRAINT `user_business_unit_map_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_location_map` ADD CONSTRAINT `user_location_map_bu_map_id_fkey` FOREIGN KEY (`bu_map_id`) REFERENCES `user_business_unit_map`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_location_map` ADD CONSTRAINT `user_location_map_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_location_map` ADD CONSTRAINT `user_location_map_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_sub_location_map` ADD CONSTRAINT `user_sub_location_map_loc_map_id_fkey` FOREIGN KEY (`loc_map_id`) REFERENCES `user_location_map`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_sub_location_map` ADD CONSTRAINT `user_sub_location_map_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_sub_location_map` ADD CONSTRAINT `user_sub_location_map_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `roles` ADD CONSTRAINT `roles_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit` ADD CONSTRAINT `business_unit_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `city`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit` ADD CONSTRAINT `business_unit_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit` ADD CONSTRAINT `business_unit_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit` ADD CONSTRAINT `business_unit_timezone_id_fkey` FOREIGN KEY (`timezone_id`) REFERENCES `timezone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_setting` ADD CONSTRAINT `business_unit_setting_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_instructor_roles` ADD CONSTRAINT `business_unit_instructor_roles_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `venue_capacity` ADD CONSTRAINT `venue_capacity_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `venue_capacity` ADD CONSTRAINT `venue_capacity_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `venue_capacity` ADD CONSTRAINT `venue_capacity_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `venue_capacity` ADD CONSTRAINT `venue_capacity_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_role_mapper` ADD CONSTRAINT `business_unit_role_mapper_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_role_mapper` ADD CONSTRAINT `business_unit_role_mapper_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_role_mapper` ADD CONSTRAINT `business_unit_role_mapper_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menus` ADD CONSTRAINT `menus_menu_group_id_fkey` FOREIGN KEY (`menu_group_id`) REFERENCES `menu_group`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menus` ADD CONSTRAINT `menus_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `menus`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_menu_bookmark` ADD CONSTRAINT `user_menu_bookmark_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_menu_access` ADD CONSTRAINT `role_menu_access_bussiness_unit_role_id_fkey` FOREIGN KEY (`bussiness_unit_role_id`) REFERENCES `business_unit_role_mapper`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_menu_access` ADD CONSTRAINT `role_menu_access_menu_id_fkey` FOREIGN KEY (`menu_id`) REFERENCES `menus`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location` ADD CONSTRAINT `location_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location` ADD CONSTRAINT `location_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `city`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location` ADD CONSTRAINT `location_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `country`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location` ADD CONSTRAINT `location_timezone_id_fkey` FOREIGN KEY (`timezone_id`) REFERENCES `timezone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sub_location` ADD CONSTRAINT `sub_location_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen` ADD CONSTRAINT `screen_active_screen_layout_id_fkey` FOREIGN KEY (`active_screen_layout_id`) REFERENCES `screen_layout`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen` ADD CONSTRAINT `screen_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen` ADD CONSTRAINT `screen_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen` ADD CONSTRAINT `screen_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen_layout` ADD CONSTRAINT `screen_layout_screen_id_fkey` FOREIGN KEY (`screen_id`) REFERENCES `screen`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen_layout_capacity` ADD CONSTRAINT `screen_layout_capacity_screen_layout_id_fkey` FOREIGN KEY (`screen_layout_id`) REFERENCES `screen_layout`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen_layout_capacity` ADD CONSTRAINT `screen_layout_capacity_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `seats` ADD CONSTRAINT `seats_screen_layout_id_fkey` FOREIGN KEY (`screen_layout_id`) REFERENCES `screen_layout`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `seats` ADD CONSTRAINT `seats_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `layout_geometry` ADD CONSTRAINT `layout_geometry_screen_layout_id_fkey` FOREIGN KEY (`screen_layout_id`) REFERENCES `screen_layout`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organization_tax_type` ADD CONSTRAINT `organization_tax_type_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organization_tax_type` ADD CONSTRAINT `organization_tax_type_tax_type_id_fkey` FOREIGN KEY (`tax_type_id`) REFERENCES `tax_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `integration` ADD CONSTRAINT `integration_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_tax_type` ADD CONSTRAINT `business_unit_tax_type_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_unit_tax_type` ADD CONSTRAINT `business_unit_tax_type_tax_type_id_fkey` FOREIGN KEY (`tax_type_id`) REFERENCES `tax_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_tax_type` ADD CONSTRAINT `location_tax_type_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_tax_type` ADD CONSTRAINT `location_tax_type_tax_type_id_fkey` FOREIGN KEY (`tax_type_id`) REFERENCES `tax_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sub_location_tax_type` ADD CONSTRAINT `sub_location_tax_type_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sub_location_tax_type` ADD CONSTRAINT `sub_location_tax_type_tax_type_id_fkey` FOREIGN KEY (`tax_type_id`) REFERENCES `tax_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `time_slot_distribution_mapper` ADD CONSTRAINT `time_slot_distribution_mapper_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `time_slot_distribution_mapper` ADD CONSTRAINT `time_slot_distribution_mapper_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `time_slot_distribution_mapper` ADD CONSTRAINT `time_slot_distribution_mapper_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `time_slot_distribution_mapper` ADD CONSTRAINT `time_slot_distribution_mapper_time_slot_range_id_fkey` FOREIGN KEY (`time_slot_range_id`) REFERENCES `time_slot_range`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket_class` ADD CONSTRAINT `ticket_class_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket_type` ADD CONSTRAINT `ticket_type_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_card` ADD CONSTRAINT `price_card_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_card_class` ADD CONSTRAINT `price_card_class_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_card_class` ADD CONSTRAINT `price_card_class_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_card_ticket_types` ADD CONSTRAINT `price_card_ticket_types_price_card_class_id_fkey` FOREIGN KEY (`price_card_class_id`) REFERENCES `price_card_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_card_ticket_types` ADD CONSTRAINT `price_card_ticket_types_ticket_type_id_fkey` FOREIGN KEY (`ticket_type_id`) REFERENCES `ticket_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing` ADD CONSTRAINT `event_pricing_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing` ADD CONSTRAINT `event_pricing_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing` ADD CONSTRAINT `event_pricing_ticket_type_id_fkey` FOREIGN KEY (`ticket_type_id`) REFERENCES `ticket_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing_schedule` ADD CONSTRAINT `event_pricing_schedule_event_pricing_id_fkey` FOREIGN KEY (`event_pricing_id`) REFERENCES `event_pricing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing_schedule` ADD CONSTRAINT `event_pricing_schedule_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing_sale_channel` ADD CONSTRAINT `event_pricing_sale_channel_event_pricing_id_fkey` FOREIGN KEY (`event_pricing_id`) REFERENCES `event_pricing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing_sale_channel` ADD CONSTRAINT `event_pricing_sale_channel_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing_vouchers` ADD CONSTRAINT `event_pricing_vouchers_event_pricing_id_fkey` FOREIGN KEY (`event_pricing_id`) REFERENCES `event_pricing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_pricing_vouchers` ADD CONSTRAINT `event_pricing_vouchers_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_time_slot` ADD CONSTRAINT `product_time_slot_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_time_slot` ADD CONSTRAINT `product_time_slot_time_slot_range_id_fkey` FOREIGN KEY (`time_slot_range_id`) REFERENCES `time_slot_range`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_rule_template` ADD CONSTRAINT `pricing_rule_template_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_rule_template` ADD CONSTRAINT `pricing_rule_template_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_rule_template_sale_channel` ADD CONSTRAINT `pricing_rule_template_sale_channel_pricing_rule_template_id_fkey` FOREIGN KEY (`pricing_rule_template_id`) REFERENCES `pricing_rule_template`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_rule_template_sale_channel` ADD CONSTRAINT `pricing_rule_template_sale_channel_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `template_configurations` ADD CONSTRAINT `template_configurations_pricing_rule_template_id_fkey` FOREIGN KEY (`pricing_rule_template_id`) REFERENCES `pricing_rule_template`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `template_configurations_config` ADD CONSTRAINT `template_configurations_config_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `template_configurations_config` ADD CONSTRAINT `template_configurations_config_product_time_slot_id_fkey` FOREIGN KEY (`product_time_slot_id`) REFERENCES `product_time_slot`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `template_configurations_config` ADD CONSTRAINT `template_configurations_config_template_configurations_id_fkey` FOREIGN KEY (`template_configurations_id`) REFERENCES `template_configurations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule` ADD CONSTRAINT `schedule_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule` ADD CONSTRAINT `schedule_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule` ADD CONSTRAINT `schedule_time_slots_fkey` FOREIGN KEY (`time_slots`) REFERENCES `product_time_slot`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_sale_channel_override` ADD CONSTRAINT `schedule_sale_channel_override_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_sale_channel_override` ADD CONSTRAINT `schedule_sale_channel_override_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_price_card` ADD CONSTRAINT `schedule_price_card_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_price_card` ADD CONSTRAINT `schedule_price_card_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_price_card` ADD CONSTRAINT `schedule_price_card_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_price_card` ADD CONSTRAINT `schedule_price_card_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_price_override` ADD CONSTRAINT `schedule_price_override_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_capacity_record` ADD CONSTRAINT `schedule_capacity_record_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_capacity_record` ADD CONSTRAINT `schedule_capacity_record_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_capacity_record` ADD CONSTRAINT `schedule_capacity_record_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_capacity_record` ADD CONSTRAINT `schedule_capacity_record_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_capacity_record` ADD CONSTRAINT `schedule_capacity_record_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_screen_id_fkey` FOREIGN KEY (`screen_id`) REFERENCES `screen`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_base_price_card_id_fkey` FOREIGN KEY (`base_price_card_id`) REFERENCES `price_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_event_series_id_fkey` FOREIGN KEY (`event_series_id`) REFERENCES `event_series`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_event_season_id_fkey` FOREIGN KEY (`event_season_id`) REFERENCES `event_season`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_translation` ADD CONSTRAINT `product_translation_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_translation` ADD CONSTRAINT `product_translation_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_organiser` ADD CONSTRAINT `event_organiser_organiser_id_fkey` FOREIGN KEY (`organiser_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_organiser` ADD CONSTRAINT `event_organiser_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_event_presenter` ADD CONSTRAINT `product_event_presenter_presenter_id_fkey` FOREIGN KEY (`presenter_id`) REFERENCES `event_presenter`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_event_presenter` ADD CONSTRAINT `product_event_presenter_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `private_session_config` ADD CONSTRAINT `private_session_config_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attribute_value`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `private_session_config` ADD CONSTRAINT `private_session_config_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `private_session_config` ADD CONSTRAINT `private_session_config_linked_product_id_fkey` FOREIGN KEY (`linked_product_id`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `private_session_config` ADD CONSTRAINT `private_session_config_parent_product_id_fkey` FOREIGN KEY (`parent_product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `private_session_config` ADD CONSTRAINT `private_session_config_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_instructor` ADD CONSTRAINT `course_instructor_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_instructor` ADD CONSTRAINT `course_instructor_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_module` ADD CONSTRAINT `course_module_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_image` ADD CONSTRAINT `product_image_image_set_id_fkey` FOREIGN KEY (`image_set_id`) REFERENCES `image_set`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_image` ADD CONSTRAINT `product_image_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attribute_value` ADD CONSTRAINT `attribute_value_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attribute`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_attribute_value` ADD CONSTRAINT `product_attribute_value_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attribute`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_attribute_value` ADD CONSTRAINT `product_attribute_value_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `addon_availability` ADD CONSTRAINT `addon_availability_addon_id_fkey` FOREIGN KEY (`addon_id`) REFERENCES `addon`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `addon_schedule_stock` ADD CONSTRAINT `addon_schedule_stock_addon_id_fkey` FOREIGN KEY (`addon_id`) REFERENCES `addon`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `addon_schedule_stock` ADD CONSTRAINT `addon_schedule_stock_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `addon_schedule_stock` ADD CONSTRAINT `addon_schedule_stock_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_addon` ADD CONSTRAINT `product_addon_addon_id_fkey` FOREIGN KEY (`addon_id`) REFERENCES `addon`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_addon` ADD CONSTRAINT `product_addon_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_distribution_channel` ADD CONSTRAINT `product_distribution_channel_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_distribution_channel` ADD CONSTRAINT `product_distribution_channel_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_distribution_channel` ADD CONSTRAINT `product_distribution_channel_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_distribution_channel` ADD CONSTRAINT `product_distribution_channel_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle` ADD CONSTRAINT `bundle_child_product_id_fkey` FOREIGN KEY (`child_product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle` ADD CONSTRAINT `bundle_parent_product_id_fkey` FOREIGN KEY (`parent_product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_price` ADD CONSTRAINT `product_price_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_price` ADD CONSTRAINT `product_price_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_price` ADD CONSTRAINT `product_price_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_access_rules` ADD CONSTRAINT `wp_product_access_rules_time_slot_range_id_fkey` FOREIGN KEY (`time_slot_range_id`) REFERENCES `time_slot_range`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_rule_product` ADD CONSTRAINT `access_rule_product_access_rule_id_fkey` FOREIGN KEY (`access_rule_id`) REFERENCES `wp_product_access_rules`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_rule_product` ADD CONSTRAINT `access_rule_product_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_template` ADD CONSTRAINT `schedule_template_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_template` ADD CONSTRAINT `schedule_template_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_template` ADD CONSTRAINT `schedule_template_instructor_role_id_fkey` FOREIGN KEY (`instructor_role_id`) REFERENCES `business_unit_instructor_roles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule` ADD CONSTRAINT `course_schedule_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attribute_value`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule` ADD CONSTRAINT `course_schedule_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule` ADD CONSTRAINT `course_schedule_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule` ADD CONSTRAINT `course_schedule_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule` ADD CONSTRAINT `course_schedule_instructor_role_id_fkey` FOREIGN KEY (`instructor_role_id`) REFERENCES `business_unit_instructor_roles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule` ADD CONSTRAINT `course_schedule_time_slot_id_fkey` FOREIGN KEY (`time_slot_id`) REFERENCES `time_slot_range`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule_customer_mapper` ADD CONSTRAINT `course_schedule_customer_mapper_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attribute_value`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule_customer_mapper` ADD CONSTRAINT `course_schedule_customer_mapper_course_schedule_id_fkey` FOREIGN KEY (`course_schedule_id`) REFERENCES `course_schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule_customer_mapper` ADD CONSTRAINT `course_schedule_customer_mapper_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule_customer_mapper` ADD CONSTRAINT `course_schedule_customer_mapper_enrollment_id_fkey` FOREIGN KEY (`enrollment_id`) REFERENCES `course_enrollment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_schedule_customer_mapper` ADD CONSTRAINT `course_schedule_customer_mapper_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_enrollment` ADD CONSTRAINT `course_enrollment_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_enrollment` ADD CONSTRAINT `course_enrollment_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_session` ADD CONSTRAINT `course_session_attribute_id_fkey` FOREIGN KEY (`attribute_id`) REFERENCES `attribute_value`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_session` ADD CONSTRAINT `course_session_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_session` ADD CONSTRAINT `course_session_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_session` ADD CONSTRAINT `course_session_time_slot_id_fkey` FOREIGN KEY (`time_slot_id`) REFERENCES `time_slot_range`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_pricing` ADD CONSTRAINT `course_pricing_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_pricing` ADD CONSTRAINT `course_pricing_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_access_date_overrides` ADD CONSTRAINT `wp_product_access_date_overrides_access_rule_id_fkey` FOREIGN KEY (`access_rule_id`) REFERENCES `wp_product_access_rules`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_redemptions` ADD CONSTRAINT `wp_product_redemptions_access_rule_id_fkey` FOREIGN KEY (`access_rule_id`) REFERENCES `wp_product_access_rules`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_redemptions` ADD CONSTRAINT `wp_product_redemptions_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rules` ADD CONSTRAINT `wp_product_pricing_rules_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rules` ADD CONSTRAINT `wp_product_pricing_rules_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rules` ADD CONSTRAINT `wp_product_pricing_rules_pricing_rule_master_id_fkey` FOREIGN KEY (`pricing_rule_master_id`) REFERENCES `pricing_rule_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rules` ADD CONSTRAINT `wp_product_pricing_rules_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rules` ADD CONSTRAINT `wp_product_pricing_rules_time_slot_range_id_fkey` FOREIGN KEY (`time_slot_range_id`) REFERENCES `time_slot_range`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rule_products` ADD CONSTRAINT `wp_product_pricing_rule_products_pricing_rule_id_fkey` FOREIGN KEY (`pricing_rule_id`) REFERENCES `wp_product_pricing_rules`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rule_products` ADD CONSTRAINT `wp_product_pricing_rule_products_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rule_products` ADD CONSTRAINT `wp_product_pricing_rule_products_time_slot_range_id_fkey` FOREIGN KEY (`time_slot_range_id`) REFERENCES `time_slot_range`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rule_dates` ADD CONSTRAINT `wp_product_pricing_rule_dates_pricing_rule_id_fkey` FOREIGN KEY (`pricing_rule_id`) REFERENCES `wp_product_pricing_rules`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wp_product_pricing_rule_weekdays` ADD CONSTRAINT `wp_product_pricing_rule_weekdays_pricing_rule_id_fkey` FOREIGN KEY (`pricing_rule_id`) REFERENCES `wp_product_pricing_rules`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation` ADD CONSTRAINT `reservation_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation` ADD CONSTRAINT `reservation_external_distributor_id_fkey` FOREIGN KEY (`external_distributor_id`) REFERENCES `distributor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation` ADD CONSTRAINT `reservation_partner_id_fkey` FOREIGN KEY (`partner_id`) REFERENCES `event_partner`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation` ADD CONSTRAINT `reservation_presenter_id_fkey` FOREIGN KEY (`presenter_id`) REFERENCES `event_presenter`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation` ADD CONSTRAINT `reservation_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation` ADD CONSTRAINT `reservation_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_event_pricing_id_fkey` FOREIGN KEY (`event_pricing_id`) REFERENCES `event_pricing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_linked_product_id_fkey` FOREIGN KEY (`linked_product_id`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_private_session_config_id_fkey` FOREIGN KEY (`private_session_config_id`) REFERENCES `private_session_config`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_swap_from_id_fkey` FOREIGN KEY (`swap_from_id`) REFERENCES `reservation_item`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item` ADD CONSTRAINT `reservation_item_ticket_type_id_fkey` FOREIGN KEY (`ticket_type_id`) REFERENCES `ticket_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_tax` ADD CONSTRAINT `reservation_item_tax_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_tax` ADD CONSTRAINT `reservation_item_tax_reservation_item_id_fkey` FOREIGN KEY (`reservation_item_id`) REFERENCES `reservation_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_tax` ADD CONSTRAINT `reservation_item_tax_tax_type_id_fkey` FOREIGN KEY (`tax_type_id`) REFERENCES `tax_type`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_addons` ADD CONSTRAINT `reservation_item_addons_addon_id_fkey` FOREIGN KEY (`addon_id`) REFERENCES `addon`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_addons` ADD CONSTRAINT `reservation_item_addons_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_addons` ADD CONSTRAINT `reservation_item_addons_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_item_addons` ADD CONSTRAINT `reservation_item_addons_reservation_item_id_fkey` FOREIGN KEY (`reservation_item_id`) REFERENCES `reservation_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_format_builder` ADD CONSTRAINT `print_format_builder_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_format_builder` ADD CONSTRAINT `print_format_builder_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_currency_id_fkey` FOREIGN KEY (`currency_id`) REFERENCES `currency`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_partner_id_fkey` FOREIGN KEY (`partner_id`) REFERENCES `event_partner`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_presenter_id_fkey` FOREIGN KEY (`presenter_id`) REFERENCES `event_presenter`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_payment_mode_id_fkey` FOREIGN KEY (`payment_mode_id`) REFERENCES `payment_mode`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_refund_approved_by_user_id_fkey` FOREIGN KEY (`refund_approved_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_master` ADD CONSTRAINT `transaction_master_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_payment` ADD CONSTRAINT `transaction_payment_currency_id_fkey` FOREIGN KEY (`currency_id`) REFERENCES `currency`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_payment` ADD CONSTRAINT `transaction_payment_payment_mode_id_fkey` FOREIGN KEY (`payment_mode_id`) REFERENCES `payment_mode`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaction_payment` ADD CONSTRAINT `transaction_payment_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_gateway_log` ADD CONSTRAINT `payment_gateway_log_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `transaction_payment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_gateway_log` ADD CONSTRAINT `payment_gateway_log_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket` ADD CONSTRAINT `ticket_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket` ADD CONSTRAINT `ticket_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket` ADD CONSTRAINT `ticket_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_code` ADD CONSTRAINT `access_code_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media_definition`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_code` ADD CONSTRAINT `access_code_ticket_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_calendar` ADD CONSTRAINT `access_calendar_access_code_id_fkey` FOREIGN KEY (`access_code_id`) REFERENCES `access_code`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_calendar` ADD CONSTRAINT `access_calendar_event_rule_id_fkey` FOREIGN KEY (`event_rule_id`) REFERENCES `event_rule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal` ADD CONSTRAINT `terminal_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal` ADD CONSTRAINT `terminal_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal` ADD CONSTRAINT `terminal_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal` ADD CONSTRAINT `terminal_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal_device` ADD CONSTRAINT `terminal_device_device_id_fkey` FOREIGN KEY (`device_id`) REFERENCES `device`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal_device` ADD CONSTRAINT `terminal_device_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `terminal_commands` ADD CONSTRAINT `terminal_commands_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `device` ADD CONSTRAINT `device_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_layout_element` ADD CONSTRAINT `print_layout_element_template_id_fkey` FOREIGN KEY (`template_id`) REFERENCES `print_template`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_job` ADD CONSTRAINT `print_job_template_id_fkey` FOREIGN KEY (`template_id`) REFERENCES `print_template`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_job` ADD CONSTRAINT `print_job_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_job` ADD CONSTRAINT `print_job_ticket_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `print_job` ADD CONSTRAINT `print_job_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `barcode_scan_link` ADD CONSTRAINT `barcode_scan_link_ticket_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `barcode_scan_link` ADD CONSTRAINT `barcode_scan_link_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `distributor` ADD CONSTRAINT `distributor_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `distributor_business_unit` ADD CONSTRAINT `distributor_business_unit_distributor_id_fkey` FOREIGN KEY (`distributor_id`) REFERENCES `distributor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `distributor_business_unit` ADD CONSTRAINT `distributor_business_unit_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `distributor_products` ADD CONSTRAINT `distributor_products_distributor_id_fkey` FOREIGN KEY (`distributor_id`) REFERENCES `distributor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `distributor_products` ADD CONSTRAINT `distributor_products_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_bin_ranges` ADD CONSTRAINT `bank_bin_ranges_bank_id_fkey` FOREIGN KEY (`bank_id`) REFERENCES `bank`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_card_networks` ADD CONSTRAINT `bank_card_networks_bank_id_fkey` FOREIGN KEY (`bank_id`) REFERENCES `bank`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_card_networks` ADD CONSTRAINT `bank_card_networks_card_network_id_fkey` FOREIGN KEY (`card_network_id`) REFERENCES `card_networks`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_schedule_usage` ADD CONSTRAINT `voucher_schedule_usage_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_schedule_usage` ADD CONSTRAINT `voucher_schedule_usage_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_schedule_usage` ADD CONSTRAINT `voucher_schedule_usage_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_ticket_type_id_fkey` FOREIGN KEY (`ticket_type_id`) REFERENCES `ticket_type`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_applicability_scope` ADD CONSTRAINT `voucher_applicability_scope_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_bank_offer` ADD CONSTRAINT `voucher_bank_offer_bank_id_fkey` FOREIGN KEY (`bank_id`) REFERENCES `bank`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_bank_offer` ADD CONSTRAINT `voucher_bank_offer_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_bank_offer_bin_range` ADD CONSTRAINT `voucher_bank_offer_bin_range_bin_range_id_fkey` FOREIGN KEY (`bin_range_id`) REFERENCES `bank_bin_ranges`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_bank_offer_bin_range` ADD CONSTRAINT `voucher_bank_offer_bin_range_voucher_bank_offer_id_fkey` FOREIGN KEY (`voucher_bank_offer_id`) REFERENCES `voucher_bank_offer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_bank_offer_card_network` ADD CONSTRAINT `voucher_bank_offer_card_network_card_network_id_fkey` FOREIGN KEY (`card_network_id`) REFERENCES `card_networks`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_bank_offer_card_network` ADD CONSTRAINT `voucher_bank_offer_card_network_voucher_bank_offer_id_fkey` FOREIGN KEY (`voucher_bank_offer_id`) REFERENCES `voucher_bank_offer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_sponsors` ADD CONSTRAINT `voucher_sponsors_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_redemption` ADD CONSTRAINT `voucher_redemption_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_redemption` ADD CONSTRAINT `voucher_redemption_sale_channel_id_fkey` FOREIGN KEY (`sale_channel_id`) REFERENCES `sale_channel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_redemption` ADD CONSTRAINT `voucher_redemption_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_audit_log` ADD CONSTRAINT `voucher_audit_log_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_notification` ADD CONSTRAINT `voucher_notification_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_notification_recipients` ADD CONSTRAINT `voucher_notification_recipients_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_notification_recipients` ADD CONSTRAINT `voucher_notification_recipients_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `offers_log` ADD CONSTRAINT `offers_log_pos_user_id_fkey` FOREIGN KEY (`pos_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `offers_log` ADD CONSTRAINT `offers_log_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `offers_log` ADD CONSTRAINT `offers_log_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `offers_log` ADD CONSTRAINT `offers_log_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `voucher`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_version` ADD CONSTRAINT `app_version_app_id_fkey` FOREIGN KEY (`app_id`) REFERENCES `app`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session` ADD CONSTRAINT `pos_session_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session` ADD CONSTRAINT `pos_session_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session` ADD CONSTRAINT `pos_session_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session` ADD CONSTRAINT `pos_session_sub_location_id_fkey` FOREIGN KEY (`sub_location_id`) REFERENCES `sub_location`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session` ADD CONSTRAINT `pos_session_terminal_id_fkey` FOREIGN KEY (`terminal_id`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session` ADD CONSTRAINT `pos_session_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session_balance` ADD CONSTRAINT `pos_session_balance_currency_id_fkey` FOREIGN KEY (`currency_id`) REFERENCES `currency`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pos_session_balance` ADD CONSTRAINT `pos_session_balance_pos_session_id_fkey` FOREIGN KEY (`pos_session_id`) REFERENCES `pos_session`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_series` ADD CONSTRAINT `event_series_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_config` ADD CONSTRAINT `event_config_layout_id_fkey` FOREIGN KEY (`layout_id`) REFERENCES `screen_layout`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_config` ADD CONSTRAINT `event_config_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_config` ADD CONSTRAINT `event_config_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_config` ADD CONSTRAINT `event_config_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_config` ADD CONSTRAINT `event_config_screen_id_fkey` FOREIGN KEY (`screen_id`) REFERENCES `screen`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_cast_and_crew` ADD CONSTRAINT `event_cast_and_crew_cast_and_crew_id_fkey` FOREIGN KEY (`cast_and_crew_id`) REFERENCES `cast_and_crew`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_cast_and_crew` ADD CONSTRAINT `event_cast_and_crew_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_timeline` ADD CONSTRAINT `event_timeline_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `event_gallery` ADD CONSTRAINT `event_gallery_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_logs` ADD CONSTRAINT `det_logs_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event` ADD CONSTRAINT `det_event_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event` ADD CONSTRAINT `det_event_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_performance` ADD CONSTRAINT `det_event_performance_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `det_event`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_category` ADD CONSTRAINT `det_event_category_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_category` ADD CONSTRAINT `det_event_category_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `det_event`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_category` ADD CONSTRAINT `det_event_category_ticket_class_id_fkey` FOREIGN KEY (`ticket_class_id`) REFERENCES `ticket_class`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_section` ADD CONSTRAINT `det_event_section_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `det_event`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_section` ADD CONSTRAINT `det_event_section_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_price_type` ADD CONSTRAINT `det_event_price_type_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `det_event`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_price_type` ADD CONSTRAINT `det_event_price_type_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_price_type` ADD CONSTRAINT `det_event_price_type_price_card_id_fkey` FOREIGN KEY (`price_card_id`) REFERENCES `price_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_ticket_price` ADD CONSTRAINT `det_event_ticket_price_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `det_event`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `det_event_ticket_price` ADD CONSTRAINT `det_event_ticket_price_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `schedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_card_config` ADD CONSTRAINT `cash_card_config_cash_card_id_fkey` FOREIGN KEY (`cash_card_id`) REFERENCES `cash_card`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_card_config` ADD CONSTRAINT `cash_card_config_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_card_transaction` ADD CONSTRAINT `cash_card_transaction_cash_card_id_fkey` FOREIGN KEY (`cash_card_id`) REFERENCES `cash_card`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_card_transaction` ADD CONSTRAINT `cash_card_transaction_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_card_transaction` ADD CONSTRAINT `cash_card_transaction_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_business_unitTovoucher` ADD CONSTRAINT `_business_unitTovoucher_A_fkey` FOREIGN KEY (`A`) REFERENCES `business_unit`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_business_unitTovoucher` ADD CONSTRAINT `_business_unitTovoucher_B_fkey` FOREIGN KEY (`B`) REFERENCES `voucher`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_attribute_valueToproduct` ADD CONSTRAINT `_attribute_valueToproduct_A_fkey` FOREIGN KEY (`A`) REFERENCES `attribute_value`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_attribute_valueToproduct` ADD CONSTRAINT `_attribute_valueToproduct_B_fkey` FOREIGN KEY (`B`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
