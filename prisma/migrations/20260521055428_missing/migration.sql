/*
  Warnings:

  - Made the column `det_status` on table `booking_record` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX `access_calendar_access_code_id_fkey` ON `access_calendar`;

-- DropIndex
DROP INDEX `access_calendar_event_rule_id_fkey` ON `access_calendar`;

-- DropIndex
DROP INDEX `attribute_value_attribute_id_fkey` ON `attribute_value`;

-- DropIndex
DROP INDEX `bank_bin_ranges_bank_id_fkey` ON `bank_bin_ranges`;

-- DropIndex
DROP INDEX `bank_card_networks_bank_id_fkey` ON `bank_card_networks`;

-- DropIndex
DROP INDEX `bank_card_networks_card_network_id_fkey` ON `bank_card_networks`;

-- DropIndex
DROP INDEX `barcode_scan_link_ticket_id_fkey` ON `barcode_scan_link`;

-- DropIndex
DROP INDEX `barcode_scan_link_transaction_id_fkey` ON `barcode_scan_link`;

-- DropIndex
DROP INDEX `bundle_child_product_id_fkey` ON `bundle`;

-- DropIndex
DROP INDEX `bundle_parent_product_id_fkey` ON `bundle`;

-- DropIndex
DROP INDEX `business_unit_city_id_fkey` ON `business_unit`;

-- DropIndex
DROP INDEX `business_unit_country_id_fkey` ON `business_unit`;

-- DropIndex
DROP INDEX `business_unit_timezone_id_fkey` ON `business_unit`;

-- DropIndex
DROP INDEX `business_unit_instructor_roles_business_unit_id_fkey` ON `business_unit_instructor_roles`;

-- DropIndex
DROP INDEX `business_unit_role_mapper_organization_id_fkey` ON `business_unit_role_mapper`;

-- DropIndex
DROP INDEX `business_unit_role_mapper_role_id_fkey` ON `business_unit_role_mapper`;

-- DropIndex
DROP INDEX `cash_card_transaction_transaction_id_fkey` ON `cash_card_transaction`;

-- DropIndex
DROP INDEX `city_country_id_fkey` ON `city`;

-- DropIndex
DROP INDEX `country_currency_id_fkey` ON `country`;

-- DropIndex
DROP INDEX `country_denomination_country_id_fkey` ON `country_denomination`;

-- DropIndex
DROP INDEX `course_instructor_instructor_id_fkey` ON `course_instructor`;

-- DropIndex
DROP INDEX `course_instructor_product_id_fkey` ON `course_instructor`;

-- DropIndex
DROP INDEX `course_module_product_id_fkey` ON `course_module`;

-- DropIndex
DROP INDEX `course_schedule_attribute_id_fkey` ON `course_schedule`;

-- DropIndex
DROP INDEX `course_schedule_instructor_id_fkey` ON `course_schedule`;

-- DropIndex
DROP INDEX `course_schedule_instructor_role_id_fkey` ON `course_schedule`;

-- DropIndex
DROP INDEX `course_schedule_time_slot_id_fkey` ON `course_schedule`;

-- DropIndex
DROP INDEX `course_schedule_customer_mapper_attribute_id_fkey` ON `course_schedule_customer_mapper`;

-- DropIndex
DROP INDEX `course_schedule_customer_mapper_enrollment_id_fkey` ON `course_schedule_customer_mapper`;

-- DropIndex
DROP INDEX `course_schedule_customer_mapper_transaction_id_fkey` ON `course_schedule_customer_mapper`;

-- DropIndex
DROP INDEX `course_session_attribute_id_fkey` ON `course_session`;

-- DropIndex
DROP INDEX `course_session_instructor_id_fkey` ON `course_session`;

-- DropIndex
DROP INDEX `designation_organization_id_fkey` ON `designation`;

-- DropIndex
DROP INDEX `det_event_category_event_id_fkey` ON `det_event_category`;

-- DropIndex
DROP INDEX `det_event_category_schedule_id_fkey` ON `det_event_category`;

-- DropIndex
DROP INDEX `det_event_category_ticket_class_id_fkey` ON `det_event_category`;

-- DropIndex
DROP INDEX `det_event_performance_event_id_fkey` ON `det_event_performance`;

-- DropIndex
DROP INDEX `det_event_price_type_event_id_fkey` ON `det_event_price_type`;

-- DropIndex
DROP INDEX `det_event_price_type_price_card_id_fkey` ON `det_event_price_type`;

-- DropIndex
DROP INDEX `det_event_price_type_schedule_id_fkey` ON `det_event_price_type`;

-- DropIndex
DROP INDEX `det_event_section_event_id_fkey` ON `det_event_section`;

-- DropIndex
DROP INDEX `det_event_section_schedule_id_fkey` ON `det_event_section`;

-- DropIndex
DROP INDEX `det_event_ticket_price_event_id_fkey` ON `det_event_ticket_price`;

-- DropIndex
DROP INDEX `det_event_ticket_price_schedule_id_fkey` ON `det_event_ticket_price`;

-- DropIndex
DROP INDEX `det_logs_transaction_id_fkey` ON `det_logs`;

-- DropIndex
DROP INDEX `device_organization_id_fkey` ON `device`;

-- DropIndex
DROP INDEX `distributor_organization_id_fkey` ON `distributor`;

-- DropIndex
DROP INDEX `employment_type_organization_id_fkey` ON `employment_type`;

-- DropIndex
DROP INDEX `event_config_layout_id_fkey` ON `event_config`;

-- DropIndex
DROP INDEX `event_config_schedule_id_fkey` ON `event_config`;

-- DropIndex
DROP INDEX `event_config_screen_id_fkey` ON `event_config`;

-- DropIndex
DROP INDEX `fnb_customization_transaction_customization_id_fkey` ON `fnb_customization_transaction`;

-- DropIndex
DROP INDEX `fnb_purchase_order_item_uom_id_fkey` ON `fnb_purchase_order_item`;

-- DropIndex
DROP INDEX `fnb_purchase_order_item_vendor_rate_id_fkey` ON `fnb_purchase_order_item`;

-- DropIndex
DROP INDEX `fnb_raw_material_default_uom_id_fkey` ON `fnb_raw_material`;

-- DropIndex
DROP INDEX `fnb_raw_material_vendor_vendor_id_fkey` ON `fnb_raw_material_vendor`;

-- DropIndex
DROP INDEX `fnb_recipe_item_uom_id_fkey` ON `fnb_recipe_item`;

-- DropIndex
DROP INDEX `fnb_reservation_transaction_id_fkey` ON `fnb_reservation`;

-- DropIndex
DROP INDEX `fnb_stock_uom_id_fkey` ON `fnb_stock`;

-- DropIndex
DROP INDEX `fnb_stock_in_uom_id_fkey` ON `fnb_stock_in`;

-- DropIndex
DROP INDEX `fnb_unit_conversion_to_uom_id_fkey` ON `fnb_unit_conversion`;

-- DropIndex
DROP INDEX `fnb_vendor_rate_uom_id_fkey` ON `fnb_vendor_rate`;

-- DropIndex
DROP INDEX `genders_organization_id_fkey` ON `genders`;

-- DropIndex
DROP INDEX `instructor_certifications_user_id_fkey` ON `instructor_certifications`;

-- DropIndex
DROP INDEX `instructor_education_user_id_fkey` ON `instructor_education`;

-- DropIndex
DROP INDEX `instructor_work_experience_user_id_fkey` ON `instructor_work_experience`;

-- DropIndex
DROP INDEX `language_translations_language_id_fkey` ON `language_translations`;

-- DropIndex
DROP INDEX `location_city_id_fkey` ON `location`;

-- DropIndex
DROP INDEX `location_country_id_fkey` ON `location`;

-- DropIndex
DROP INDEX `location_timezone_id_fkey` ON `location`;

-- DropIndex
DROP INDEX `location_tax_type_location_id_fkey` ON `location_tax_type`;

-- DropIndex
DROP INDEX `location_tax_type_tax_type_id_fkey` ON `location_tax_type`;

-- DropIndex
DROP INDEX `loyalty_earn_rule_tier_id_fkey` ON `loyalty_earn_rule`;

-- DropIndex
DROP INDEX `loyalty_manual_adjustment_admin_id_fkey` ON `loyalty_manual_adjustment`;

-- DropIndex
DROP INDEX `loyalty_manual_adjustment_member_id_fkey` ON `loyalty_manual_adjustment`;

-- DropIndex
DROP INDEX `loyalty_member_tier_id_fkey` ON `loyalty_member`;

-- DropIndex
DROP INDEX `loyalty_redemption_rule_tier_id_fkey` ON `loyalty_redemption_rule`;

-- DropIndex
DROP INDEX `menus_menu_group_id_fkey` ON `menus`;

-- DropIndex
DROP INDEX `menus_parent_id_fkey` ON `menus`;

-- DropIndex
DROP INDEX `offers_log_pos_user_id_fkey` ON `offers_log`;

-- DropIndex
DROP INDEX `offers_log_product_id_fkey` ON `offers_log`;

-- DropIndex
DROP INDEX `organization_city_id_fkey` ON `organization`;

-- DropIndex
DROP INDEX `organization_country_id_fkey` ON `organization`;

-- DropIndex
DROP INDEX `organization_currency_id_fkey` ON `organization`;

-- DropIndex
DROP INDEX `organization_timezone_id_fkey` ON `organization`;

-- DropIndex
DROP INDEX `organization_tax_type_organization_id_fkey` ON `organization_tax_type`;

-- DropIndex
DROP INDEX `organization_tax_type_tax_type_id_fkey` ON `organization_tax_type`;

-- DropIndex
DROP INDEX `payment_gateway_log_payment_id_fkey` ON `payment_gateway_log`;

-- DropIndex
DROP INDEX `pos_session_location_id_fkey` ON `pos_session`;

-- DropIndex
DROP INDEX `pos_session_organization_id_fkey` ON `pos_session`;

-- DropIndex
DROP INDEX `pos_session_sub_location_id_fkey` ON `pos_session`;

-- DropIndex
DROP INDEX `pos_session_balance_currency_id_fkey` ON `pos_session_balance`;

-- DropIndex
DROP INDEX `price_card_class_ticket_class_id_fkey` ON `price_card_class`;

-- DropIndex
DROP INDEX `price_card_ticket_types_ticket_type_id_fkey` ON `price_card_ticket_types`;

-- DropIndex
DROP INDEX `pricing_rule_template_business_unit_id_fkey` ON `pricing_rule_template`;

-- DropIndex
DROP INDEX `pricing_rule_template_product_id_fkey` ON `pricing_rule_template`;

-- DropIndex
DROP INDEX `pricing_rule_template_sale_channel_pricing_rule_template_id_fkey` ON `pricing_rule_template_sale_channel`;

-- DropIndex
DROP INDEX `pricing_rule_template_sale_channel_sale_channel_id_fkey` ON `pricing_rule_template_sale_channel`;

-- DropIndex
DROP INDEX `print_job_template_id_fkey` ON `print_job`;

-- DropIndex
DROP INDEX `print_job_terminal_id_fkey` ON `print_job`;

-- DropIndex
DROP INDEX `print_job_ticket_id_fkey` ON `print_job`;

-- DropIndex
DROP INDEX `print_job_transaction_id_fkey` ON `print_job`;

-- DropIndex
DROP INDEX `print_layout_element_template_id_fkey` ON `print_layout_element`;

-- DropIndex
DROP INDEX `private_session_config_attribute_id_fkey` ON `private_session_config`;

-- DropIndex
DROP INDEX `private_session_config_instructor_id_fkey` ON `private_session_config`;

-- DropIndex
DROP INDEX `private_session_config_linked_product_id_fkey` ON `private_session_config`;

-- DropIndex
DROP INDEX `private_session_config_parent_product_id_fkey` ON `private_session_config`;

-- DropIndex
DROP INDEX `private_session_config_price_card_id_fkey` ON `private_session_config`;

-- DropIndex
DROP INDEX `product_base_price_card_id_fkey` ON `product`;

-- DropIndex
DROP INDEX `product_event_season_id_fkey` ON `product`;

-- DropIndex
DROP INDEX `product_location_id_fkey` ON `product`;

-- DropIndex
DROP INDEX `product_screen_id_fkey` ON `product`;

-- DropIndex
DROP INDEX `product_sub_location_id_fkey` ON `product`;

-- DropIndex
DROP INDEX `product_voucher_id_fkey` ON `product`;

-- DropIndex
DROP INDEX `product_addon_addon_id_fkey` ON `product_addon`;

-- DropIndex
DROP INDEX `product_attribute_value_attribute_id_fkey` ON `product_attribute_value`;

-- DropIndex
DROP INDEX `product_distribution_channel_location_id_fkey` ON `product_distribution_channel`;

-- DropIndex
DROP INDEX `product_distribution_channel_sub_location_id_fkey` ON `product_distribution_channel`;

-- DropIndex
DROP INDEX `product_image_image_set_id_fkey` ON `product_image`;

-- DropIndex
DROP INDEX `product_image_product_id_fkey` ON `product_image`;

-- DropIndex
DROP INDEX `product_price_price_card_id_fkey` ON `product_price`;

-- DropIndex
DROP INDEX `product_time_slot_time_slot_range_id_fkey` ON `product_time_slot`;

-- DropIndex
DROP INDEX `product_translation_language_id_fkey` ON `product_translation`;

-- DropIndex
DROP INDEX `reservation_external_distributor_id_fkey` ON `reservation`;

-- DropIndex
DROP INDEX `reservation_partner_id_fkey` ON `reservation`;

-- DropIndex
DROP INDEX `reservation_presenter_id_fkey` ON `reservation`;

-- DropIndex
DROP INDEX `reservation_item_event_pricing_id_fkey` ON `reservation_item`;

-- DropIndex
DROP INDEX `reservation_item_linked_product_id_fkey` ON `reservation_item`;

-- DropIndex
DROP INDEX `reservation_item_private_session_config_id_fkey` ON `reservation_item`;

-- DropIndex
DROP INDEX `reservation_item_ticket_class_id_fkey` ON `reservation_item`;

-- DropIndex
DROP INDEX `reservation_item_ticket_type_id_fkey` ON `reservation_item`;

-- DropIndex
DROP INDEX `reservation_item_addons_addon_id_fkey` ON `reservation_item_addons`;

-- DropIndex
DROP INDEX `reservation_item_addons_product_id_fkey` ON `reservation_item_addons`;

-- DropIndex
DROP INDEX `reservation_item_tax_reservation_id_fkey` ON `reservation_item_tax`;

-- DropIndex
DROP INDEX `reservation_item_tax_tax_type_id_fkey` ON `reservation_item_tax`;

-- DropIndex
DROP INDEX `role_menu_access_bussiness_unit_role_id_fkey` ON `role_menu_access`;

-- DropIndex
DROP INDEX `role_menu_access_menu_id_fkey` ON `role_menu_access`;

-- DropIndex
DROP INDEX `roles_organization_id_fkey` ON `roles`;

-- DropIndex
DROP INDEX `schedule_capacity_record_business_unit_id_fkey` ON `schedule_capacity_record`;

-- DropIndex
DROP INDEX `schedule_capacity_record_organization_id_fkey` ON `schedule_capacity_record`;

-- DropIndex
DROP INDEX `schedule_capacity_record_ticket_class_id_fkey` ON `schedule_capacity_record`;

-- DropIndex
DROP INDEX `schedule_price_card_price_card_id_fkey` ON `schedule_price_card`;

-- DropIndex
DROP INDEX `schedule_price_card_sale_channel_id_fkey` ON `schedule_price_card`;

-- DropIndex
DROP INDEX `schedule_price_card_schedule_id_fkey` ON `schedule_price_card`;

-- DropIndex
DROP INDEX `schedule_price_card_voucher_id_fkey` ON `schedule_price_card`;

-- DropIndex
DROP INDEX `schedule_template_business_unit_id_fkey` ON `schedule_template`;

-- DropIndex
DROP INDEX `schedule_template_instructor_id_fkey` ON `schedule_template`;

-- DropIndex
DROP INDEX `schedule_template_instructor_role_id_fkey` ON `schedule_template`;

-- DropIndex
DROP INDEX `seats_screen_layout_id_fkey` ON `seats`;

-- DropIndex
DROP INDEX `seats_ticket_class_id_fkey` ON `seats`;

-- DropIndex
DROP INDEX `sub_location_tax_type_sub_location_id_fkey` ON `sub_location_tax_type`;

-- DropIndex
DROP INDEX `sub_location_tax_type_tax_type_id_fkey` ON `sub_location_tax_type`;

-- DropIndex
DROP INDEX `support_ticket_assignments_assigned_by_fkey` ON `support_ticket_assignments`;

-- DropIndex
DROP INDEX `support_ticket_assignments_assigned_user_id_fkey` ON `support_ticket_assignments`;

-- DropIndex
DROP INDEX `support_ticket_assignments_support_ticket_id_fkey` ON `support_ticket_assignments`;

-- DropIndex
DROP INDEX `support_ticket_assignments_usersId_fkey` ON `support_ticket_assignments`;

-- DropIndex
DROP INDEX `support_ticket_attachments_support_ticket_id_fkey` ON `support_ticket_attachments`;

-- DropIndex
DROP INDEX `support_ticket_comments_support_ticket_id_fkey` ON `support_ticket_comments`;

-- DropIndex
DROP INDEX `support_ticket_comments_user_id_fkey` ON `support_ticket_comments`;

-- DropIndex
DROP INDEX `support_ticket_tags_support_ticket_id_fkey` ON `support_ticket_tags`;

-- DropIndex
DROP INDEX `support_tickets_user_id_fkey` ON `support_tickets`;

-- DropIndex
DROP INDEX `template_configurations_pricing_rule_template_id_fkey` ON `template_configurations`;

-- DropIndex
DROP INDEX `template_configurations_config_price_card_id_fkey` ON `template_configurations_config`;

-- DropIndex
DROP INDEX `template_configurations_config_product_time_slot_id_fkey` ON `template_configurations_config`;

-- DropIndex
DROP INDEX `template_configurations_config_template_configurations_id_fkey` ON `template_configurations_config`;

-- DropIndex
DROP INDEX `terminal_location_id_fkey` ON `terminal`;

-- DropIndex
DROP INDEX `terminal_sub_location_id_fkey` ON `terminal`;

-- DropIndex
DROP INDEX `terminal_user_id_fkey` ON `terminal`;

-- DropIndex
DROP INDEX `terminal_commands_terminal_id_fkey` ON `terminal_commands`;

-- DropIndex
DROP INDEX `terminal_device_device_id_fkey` ON `terminal_device`;

-- DropIndex
DROP INDEX `terminal_device_terminal_id_fkey` ON `terminal_device`;

-- DropIndex
DROP INDEX `ticket_sub_location_id_fkey` ON `ticket`;

-- DropIndex
DROP INDEX `time_slot_distribution_mapper_location_id_fkey` ON `time_slot_distribution_mapper`;

-- DropIndex
DROP INDEX `time_slot_distribution_mapper_sub_location_id_fkey` ON `time_slot_distribution_mapper`;

-- DropIndex
DROP INDEX `timezone_country_id_fkey` ON `timezone`;

-- DropIndex
DROP INDEX `token_business_unit_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `token_country_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `token_currency_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `token_location_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `token_organization_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `token_sub_location_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `token_terminal_id_fkey` ON `token`;

-- DropIndex
DROP INDEX `transaction_master_currency_id_fkey` ON `transaction_master`;

-- DropIndex
DROP INDEX `transaction_master_partner_id_fkey` ON `transaction_master`;

-- DropIndex
DROP INDEX `transaction_master_payment_mode_id_fkey` ON `transaction_master`;

-- DropIndex
DROP INDEX `transaction_master_presenter_id_fkey` ON `transaction_master`;

-- DropIndex
DROP INDEX `transaction_master_refund_approved_by_user_id_fkey` ON `transaction_master`;

-- DropIndex
DROP INDEX `transaction_payment_currency_id_fkey` ON `transaction_payment`;

-- DropIndex
DROP INDEX `transaction_payment_payment_mode_id_fkey` ON `transaction_payment`;

-- DropIndex
DROP INDEX `user_business_unit_map_business_unit_id_fkey` ON `user_business_unit_map`;

-- DropIndex
DROP INDEX `user_business_unit_map_organization_id_fkey` ON `user_business_unit_map`;

-- DropIndex
DROP INDEX `user_expertise_mapper_expertise_id_fkey` ON `user_expertise_mapper`;

-- DropIndex
DROP INDEX `user_location_map_bu_map_id_fkey` ON `user_location_map`;

-- DropIndex
DROP INDEX `user_location_map_location_id_fkey` ON `user_location_map`;

-- DropIndex
DROP INDEX `user_sub_location_map_loc_map_id_fkey` ON `user_sub_location_map`;

-- DropIndex
DROP INDEX `user_sub_location_map_sub_location_id_fkey` ON `user_sub_location_map`;

-- DropIndex
DROP INDEX `users_business_unit_id_fkey` ON `users`;

-- DropIndex
DROP INDEX `users_designation_id_fkey` ON `users`;

-- DropIndex
DROP INDEX `users_employment_typeId_fkey` ON `users`;

-- DropIndex
DROP INDEX `users_gender_id_fkey` ON `users`;

-- DropIndex
DROP INDEX `venue_capacity_business_unit_id_fkey` ON `venue_capacity`;

-- DropIndex
DROP INDEX `venue_capacity_location_id_fkey` ON `venue_capacity`;

-- DropIndex
DROP INDEX `venue_capacity_sub_location_id_fkey` ON `venue_capacity`;

-- DropIndex
DROP INDEX `venue_capacity_ticket_class_id_fkey` ON `venue_capacity`;

-- DropIndex
DROP INDEX `voucher_applicability_scope_business_unit_id_fkey` ON `voucher_applicability_scope`;

-- DropIndex
DROP INDEX `voucher_applicability_scope_organization_id_fkey` ON `voucher_applicability_scope`;

-- DropIndex
DROP INDEX `voucher_applicability_scope_price_card_id_fkey` ON `voucher_applicability_scope`;

-- DropIndex
DROP INDEX `voucher_applicability_scope_sale_channel_id_fkey` ON `voucher_applicability_scope`;

-- DropIndex
DROP INDEX `voucher_applicability_scope_ticket_class_id_fkey` ON `voucher_applicability_scope`;

-- DropIndex
DROP INDEX `voucher_applicability_scope_ticket_type_id_fkey` ON `voucher_applicability_scope`;

-- DropIndex
DROP INDEX `voucher_bank_offer_bank_id_fkey` ON `voucher_bank_offer`;

-- DropIndex
DROP INDEX `voucher_bank_offer_voucher_id_fkey` ON `voucher_bank_offer`;

-- DropIndex
DROP INDEX `voucher_bank_offer_bin_range_bin_range_id_fkey` ON `voucher_bank_offer_bin_range`;

-- DropIndex
DROP INDEX `voucher_bank_offer_card_network_card_network_id_fkey` ON `voucher_bank_offer_card_network`;

-- DropIndex
DROP INDEX `voucher_bank_offer_card_network_voucher_bank_offer_id_fkey` ON `voucher_bank_offer_card_network`;

-- DropIndex
DROP INDEX `voucher_notification_voucher_id_fkey` ON `voucher_notification`;

-- DropIndex
DROP INDEX `voucher_notification_recipients_customer_id_fkey` ON `voucher_notification_recipients`;

-- DropIndex
DROP INDEX `voucher_notification_recipients_voucher_id_fkey` ON `voucher_notification_recipients`;

-- DropIndex
DROP INDEX `voucher_redemption_sale_channel_id_fkey` ON `voucher_redemption`;

-- DropIndex
DROP INDEX `voucher_sponsors_voucher_id_fkey` ON `voucher_sponsors`;

-- DropIndex
DROP INDEX `wp_product_access_date_overrides_access_rule_id_fkey` ON `wp_product_access_date_overrides`;

-- DropIndex
DROP INDEX `wp_product_pricing_rule_dates_pricing_rule_id_fkey` ON `wp_product_pricing_rule_dates`;

-- DropIndex
DROP INDEX `wp_product_pricing_rule_products_time_slot_range_id_fkey` ON `wp_product_pricing_rule_products`;

-- DropIndex
DROP INDEX `wp_product_pricing_rule_weekdays_pricing_rule_id_fkey` ON `wp_product_pricing_rule_weekdays`;

-- DropIndex
DROP INDEX `wp_product_pricing_rules_price_card_id_fkey` ON `wp_product_pricing_rules`;

-- DropIndex
DROP INDEX `wp_product_pricing_rules_pricing_rule_master_id_fkey` ON `wp_product_pricing_rules`;

-- DropIndex
DROP INDEX `wp_product_pricing_rules_time_slot_range_id_fkey` ON `wp_product_pricing_rules`;

-- DropIndex
DROP INDEX `wp_product_redemptions_access_rule_id_fkey` ON `wp_product_redemptions`;

-- DropIndex
DROP INDEX `wp_product_redemptions_product_id_fkey` ON `wp_product_redemptions`;

-- AlterTable
ALTER TABLE `booking_record` ADD COLUMN `det_order_id` VARCHAR(191) NULL,
    MODIFY `addon_ids` JSON NULL,
    MODIFY `addon_names` JSON NULL,
    MODIFY `addon_quantities` JSON NULL,
    MODIFY `addon_unit_prices` JSON NULL,
    MODIFY `addon_unit_taxes` JSON NULL,
    MODIFY `addon_total_prices` JSON NULL,
    MODIFY `tax_type_ids` JSON NULL,
    MODIFY `tax_type_names` JSON NULL,
    MODIFY `tax_natures` JSON NULL,
    MODIFY `tax_values` JSON NULL,
    MODIFY `tax_amounts` JSON NULL,
    MODIFY `payment_reference_numbers` JSON NULL,
    MODIFY `payment_amounts` JSON NULL,
    MODIFY `payment_gateway_names` JSON NULL,
    MODIFY `payment_gateway_transaction_ids` JSON NULL,
    MODIFY `det_status` ENUM('DET', 'DET_CANCELLED', 'DET_PROGRESS', 'DET_COMPLETED', 'NON_DET') NOT NULL DEFAULT 'NON_DET',
    MODIFY `event_organiser_id` JSON NULL,
    MODIFY `event_organiser_name` JSON NULL,
    MODIFY `gift_card_applied_amounts` JSON NULL,
    MODIFY `gift_card_ids` JSON NULL,
    MODIFY `gift_card_numbers` JSON NULL,
    MODIFY `gift_card_amounts` JSON NULL,
    MODIFY `gift_card_balances` JSON NULL;

-- AlterTable
ALTER TABLE `email_log` MODIFY `body_html` LONGTEXT NULL,
    MODIFY `body_text` LONGTEXT NULL;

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
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_reservation_item_id_fkey` FOREIGN KEY (`reservation_item_id`) REFERENCES `reservation_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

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
