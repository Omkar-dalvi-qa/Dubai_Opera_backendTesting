-- CreateTable
CREATE TABLE "pricing_rule_template" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "business_unit_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rule_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rule_template_product" (
    "id" SERIAL NOT NULL,
    "pricing_rule_template_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rule_template_product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rule_template_sale_channel" (
    "id" SERIAL NOT NULL,
    "pricing_rule_template_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rule_template_sale_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_configurations" (
    "id" SERIAL NOT NULL,
    "pricing_rule_template_id" INTEGER NOT NULL,
    "date_from" TIMESTAMP(3) NOT NULL,
    "date_to" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "template_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_configurations_config" (
    "id" SERIAL NOT NULL,
    "template_configurations_id" INTEGER NOT NULL,
    "day_of_week" TEXT NOT NULL,
    "time_slot_id" INTEGER NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "template_configurations_config_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "pricing_rule_template" ADD CONSTRAINT "pricing_rule_template_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule_template_product" ADD CONSTRAINT "pricing_rule_template_product_pricing_rule_template_id_fkey" FOREIGN KEY ("pricing_rule_template_id") REFERENCES "pricing_rule_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule_template_product" ADD CONSTRAINT "pricing_rule_template_product_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule_template_sale_channel" ADD CONSTRAINT "pricing_rule_template_sale_channel_pricing_rule_template_i_fkey" FOREIGN KEY ("pricing_rule_template_id") REFERENCES "pricing_rule_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule_template_sale_channel" ADD CONSTRAINT "pricing_rule_template_sale_channel_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_configurations" ADD CONSTRAINT "template_configurations_pricing_rule_template_id_fkey" FOREIGN KEY ("pricing_rule_template_id") REFERENCES "pricing_rule_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_configurations_config" ADD CONSTRAINT "template_configurations_config_template_configurations_id_fkey" FOREIGN KEY ("template_configurations_id") REFERENCES "template_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_configurations_config" ADD CONSTRAINT "template_configurations_config_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_configurations_config" ADD CONSTRAINT "template_configurations_config_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
