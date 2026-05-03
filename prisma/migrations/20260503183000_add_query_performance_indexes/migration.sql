-- CreateIndex
CREATE INDEX "access_rule_product_product_id_idx" ON "access_rule_product"("product_id");

-- CreateIndex
CREATE INDEX "addon_is_deleted_is_active_idx" ON "addon"("is_deleted", "is_active");

-- CreateIndex
CREATE INDEX "addon_availability_addon_id_idx" ON "addon_availability"("addon_id");

-- CreateIndex
CREATE INDEX "audit_log_entity_entity_id_idx" ON "audit_log"("entity", "entity_id");

-- CreateIndex
CREATE INDEX "audit_log_user_id_created_at_idx" ON "audit_log"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "business_unit_organization_id_is_deleted_idx" ON "business_unit"("organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "business_unit_tax_type_business_unit_id_idx" ON "business_unit_tax_type"("business_unit_id");

-- CreateIndex
CREATE INDEX "business_unit_tax_type_tax_type_id_idx" ON "business_unit_tax_type"("tax_type_id");

-- CreateIndex
CREATE INDEX "category_is_deleted_idx" ON "category"("is_deleted");

-- CreateIndex
CREATE INDEX "course_enrollment_customer_id_idx" ON "course_enrollment"("customer_id");

-- CreateIndex
CREATE INDEX "course_enrollment_transaction_id_idx" ON "course_enrollment"("transaction_id");

-- CreateIndex
CREATE INDEX "course_schedule_business_unit_id_date_idx" ON "course_schedule"("business_unit_id", "date");

-- CreateIndex
CREATE INDEX "course_schedule_course_id_idx" ON "course_schedule"("course_id");

-- CreateIndex
CREATE INDEX "course_schedule_customer_mapper_course_schedule_id_idx" ON "course_schedule_customer_mapper"("course_schedule_id");

-- CreateIndex
CREATE INDEX "course_schedule_customer_mapper_customer_id_idx" ON "course_schedule_customer_mapper"("customer_id");

-- CreateIndex
CREATE INDEX "customer_email_idx" ON "customer"("email");

-- CreateIndex
CREATE INDEX "customer_is_deleted_idx" ON "customer"("is_deleted");

-- CreateIndex
CREATE INDEX "customer_phone_idx" ON "customer"("phone");

-- CreateIndex
CREATE INDEX "event_organiser_organiser_id_idx" ON "event_organiser"("organiser_id");

-- CreateIndex
CREATE INDEX "event_organiser_product_id_idx" ON "event_organiser"("product_id");

-- CreateIndex
CREATE INDEX "instructor_skills_user_id_idx" ON "instructor_skills"("user_id");

-- CreateIndex
CREATE INDEX "location_business_unit_id_is_deleted_idx" ON "location"("business_unit_id", "is_deleted");

-- CreateIndex
CREATE INDEX "loyalty_point_ledger_member_id_created_at_idx" ON "loyalty_point_ledger"("member_id", "created_at");

-- CreateIndex
CREATE INDEX "loyalty_point_ledger_transaction_id_idx" ON "loyalty_point_ledger"("transaction_id");

-- CreateIndex
CREATE INDEX "organization_is_deleted_idx" ON "organization"("is_deleted");

-- CreateIndex
CREATE INDEX "payment_gateway_log_transaction_id_idx" ON "payment_gateway_log"("transaction_id");

-- CreateIndex
CREATE INDEX "pos_session_business_unit_id_session_date_idx" ON "pos_session"("business_unit_id", "session_date");

-- CreateIndex
CREATE INDEX "pos_session_terminal_id_idx" ON "pos_session"("terminal_id");

-- CreateIndex
CREATE INDEX "pos_session_user_id_session_date_idx" ON "pos_session"("user_id", "session_date");

-- CreateIndex
CREATE INDEX "pos_session_balance_pos_session_id_idx" ON "pos_session_balance"("pos_session_id");

-- CreateIndex
CREATE INDEX "price_card_business_unit_id_is_deleted_idx" ON "price_card"("business_unit_id", "is_deleted");

-- CreateIndex
CREATE INDEX "price_card_class_price_card_id_idx" ON "price_card_class"("price_card_id");

-- CreateIndex
CREATE INDEX "price_card_ticket_types_price_card_class_id_idx" ON "price_card_ticket_types"("price_card_class_id");

-- CreateIndex
CREATE INDEX "product_business_unit_id_is_deleted_idx" ON "product"("business_unit_id", "is_deleted");

-- CreateIndex
CREATE INDEX "product_category_id_idx" ON "product"("category_id");

-- CreateIndex
CREATE INDEX "product_created_at_idx" ON "product"("created_at");

-- CreateIndex
CREATE INDEX "product_event_series_id_idx" ON "product"("event_series_id");

-- CreateIndex
CREATE INDEX "product_organization_id_is_deleted_idx" ON "product"("organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "product_product_type_is_deleted_idx" ON "product"("product_type", "is_deleted");

-- CreateIndex
CREATE INDEX "product_status_is_deleted_idx" ON "product"("status", "is_deleted");

-- CreateIndex
CREATE INDEX "product_distribution_channel_business_unit_id_idx" ON "product_distribution_channel"("business_unit_id");

-- CreateIndex
CREATE INDEX "product_distribution_channel_product_id_idx" ON "product_distribution_channel"("product_id");

-- CreateIndex
CREATE INDEX "product_price_product_id_is_deleted_idx" ON "product_price"("product_id", "is_deleted");

-- CreateIndex
CREATE INDEX "product_price_sale_channel_id_idx" ON "product_price"("sale_channel_id");

-- CreateIndex
CREATE INDEX "product_translation_product_id_idx" ON "product_translation"("product_id");

-- CreateIndex
CREATE INDEX "reservation_created_at_idx" ON "reservation"("created_at");

-- CreateIndex
CREATE INDEX "reservation_customer_id_idx" ON "reservation"("customer_id");

-- CreateIndex
CREATE INDEX "reservation_status_expires_at_idx" ON "reservation"("status", "expires_at");

-- CreateIndex
CREATE INDEX "reservation_terminal_id_idx" ON "reservation"("terminal_id");

-- CreateIndex
CREATE INDEX "reservation_user_id_idx" ON "reservation"("user_id");

-- CreateIndex
CREATE INDEX "reservation_item_product_id_idx" ON "reservation_item"("product_id");

-- CreateIndex
CREATE INDEX "reservation_item_reservation_id_idx" ON "reservation_item"("reservation_id");

-- CreateIndex
CREATE INDEX "reservation_item_addons_reservation_id_idx" ON "reservation_item_addons"("reservation_id");

-- CreateIndex
CREATE INDEX "reservation_item_addons_reservation_item_id_idx" ON "reservation_item_addons"("reservation_item_id");

-- CreateIndex
CREATE INDEX "schedule_business_unit_id_is_deleted_idx" ON "schedule"("business_unit_id", "is_deleted");

-- CreateIndex
CREATE INDEX "schedule_date_idx" ON "schedule"("date");

-- CreateIndex
CREATE INDEX "schedule_product_id_is_deleted_idx" ON "schedule"("product_id", "is_deleted");

-- CreateIndex
CREATE INDEX "schedule_time_slots_idx" ON "schedule"("time_slots");

-- CreateIndex
CREATE INDEX "schedule_capacity_record_product_id_is_deleted_idx" ON "schedule_capacity_record"("product_id", "is_deleted");

-- CreateIndex
CREATE INDEX "schedule_capacity_record_schedule_id_idx" ON "schedule_capacity_record"("schedule_id");

-- CreateIndex
CREATE INDEX "schedule_price_override_schedule_id_idx" ON "schedule_price_override"("schedule_id");

-- CreateIndex
CREATE INDEX "sub_location_location_id_is_deleted_idx" ON "sub_location"("location_id", "is_deleted");

-- CreateIndex
CREATE INDEX "terminal_business_unit_id_is_deleted_idx" ON "terminal"("business_unit_id", "is_deleted");

-- CreateIndex
CREATE INDEX "ticket_schedule_id_idx" ON "ticket"("schedule_id");

-- CreateIndex
CREATE INDEX "ticket_transaction_id_idx" ON "ticket"("transaction_id");

-- CreateIndex
CREATE INDEX "ticket_class_organization_id_is_deleted_idx" ON "ticket_class"("organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "ticket_type_organization_id_is_deleted_idx" ON "ticket_type"("organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "time_slot_distribution_mapper_business_unit_id_idx" ON "time_slot_distribution_mapper"("business_unit_id");

-- CreateIndex
CREATE INDEX "time_slot_distribution_mapper_time_slot_range_id_idx" ON "time_slot_distribution_mapper"("time_slot_range_id");

-- CreateIndex
CREATE INDEX "time_slot_range_is_deleted_idx" ON "time_slot_range"("is_deleted");

-- CreateIndex
CREATE INDEX "transaction_master_customer_id_idx" ON "transaction_master"("customer_id");

-- CreateIndex
CREATE INDEX "transaction_master_payment_date_idx" ON "transaction_master"("payment_date");

-- CreateIndex
CREATE INDEX "transaction_master_payment_status_created_at_idx" ON "transaction_master"("payment_status", "created_at");

-- CreateIndex
CREATE INDEX "transaction_master_reservation_id_idx" ON "transaction_master"("reservation_id");

-- CreateIndex
CREATE INDEX "transaction_master_terminal_id_idx" ON "transaction_master"("terminal_id");

-- CreateIndex
CREATE INDEX "transaction_master_user_id_idx" ON "transaction_master"("user_id");

-- CreateIndex
CREATE INDEX "transaction_payment_transaction_id_idx" ON "transaction_payment"("transaction_id");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_organization_id_is_deleted_idx" ON "users"("organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "voucher_code_idx" ON "voucher"("code");

-- CreateIndex
CREATE INDEX "voucher_is_deleted_voucher_status_idx" ON "voucher"("is_deleted", "voucher_status");

-- CreateIndex
CREATE INDEX "voucher_applicability_scope_product_id_idx" ON "voucher_applicability_scope"("product_id");

-- CreateIndex
CREATE INDEX "voucher_applicability_scope_voucher_id_idx" ON "voucher_applicability_scope"("voucher_id");

-- CreateIndex
CREATE INDEX "voucher_audit_log_voucher_id_created_at_idx" ON "voucher_audit_log"("voucher_id", "created_at");

-- CreateIndex
CREATE INDEX "voucher_redemption_customer_id_idx" ON "voucher_redemption"("customer_id");

-- CreateIndex
CREATE INDEX "voucher_redemption_voucher_id_created_at_idx" ON "voucher_redemption"("voucher_id", "created_at");

-- CreateIndex
CREATE INDEX "wp_product_access_rules_time_slot_range_id_idx" ON "wp_product_access_rules"("time_slot_range_id");

-- CreateIndex
CREATE INDEX "wp_product_pricing_rule_products_product_id_idx" ON "wp_product_pricing_rule_products"("product_id");

-- CreateIndex
CREATE INDEX "wp_product_pricing_rules_business_unit_id_is_deleted_idx" ON "wp_product_pricing_rules"("business_unit_id", "is_deleted");

-- CreateIndex
CREATE INDEX "wp_product_pricing_rules_sale_channel_id_idx" ON "wp_product_pricing_rules"("sale_channel_id");
