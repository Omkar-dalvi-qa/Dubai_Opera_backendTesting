/*
  Warnings:

  - The primary key for the `access_calendar` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `access_calendar` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `event_rule_id` column on the `access_calendar` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `access_code` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `access_code` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `ticket_id` column on the `access_code` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `audit_log` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `audit_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `barcode_scan_link` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `barcode_scan_link` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `ticket_id` column on the `barcode_scan_link` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `transaction_id` column on the `barcode_scan_link` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `bundle` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `bundle` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `business_unit` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `business_unit` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `country_id` column on the `business_unit` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `city_id` column on the `business_unit` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `timezone_id` column on the `business_unit` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `business_unit_role_mapper` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `business_unit_role_mapper` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `business_unit_role_mapper` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `business_unit_tax_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `business_unit_tax_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `category` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `category` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `city` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `city` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `country` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `country` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currency_id` column on the `country` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `currency` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `currency` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `designation` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `designation` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `device` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `device` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `device_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `device_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `distributor` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `distributor` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `organization_id` column on the `distributor` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `distributor_setting` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `distributor_setting` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `email_log` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `email_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `employment_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `employment_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `event_rule` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `event_rule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `expertise` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `expertise` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `genders` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `genders` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `location` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `location` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `country_id` column on the `location` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `city_id` column on the `location` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `timezone_id` column on the `location` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `location_tax_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `location_tax_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_earn_rule` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_earn_rule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `tier_id` column on the `loyalty_earn_rule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_earn_rule_audit_log` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_earn_rule_audit_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_manual_adjustment` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_manual_adjustment` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_member` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_member` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `tier_id` column on the `loyalty_member` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_point_ledger` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_point_ledger` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `transaction_id` column on the `loyalty_point_ledger` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_redemption_rule` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_redemption_rule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `tier_id` column on the `loyalty_redemption_rule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_redemption_rule_audit_log` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_redemption_rule_audit_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `loyalty_tier` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `loyalty_tier` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `media_definition` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `media_definition` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `organization_id` column on the `media_definition` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `menu_group` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `menu_group` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `menus` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `menus` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `parent_id` column on the `menus` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `organization` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `organization` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currency_id` column on the `organization` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `timezone_id` column on the `organization` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `country_id` column on the `organization` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `city_id` column on the `organization` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `organization_tax_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `organization_tax_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `password_reset_token` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `password_reset_token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `payment_gateway_log` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `payment_gateway_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `payment_id` column on the `payment_gateway_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `payment_mode` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `payment_mode` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `pos_session` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `pos_session` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `pos_session` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `location_id` column on the `pos_session` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `pos_session` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `pos_session_balance` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `pos_session_balance` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currency_id` column on the `pos_session_balance` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `price_card` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `price_card` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `price_card_class` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `price_card_class` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `price_card_ticket_types` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `price_card_ticket_types` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `print_format_builder` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `print_format_builder` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `print_format_builder` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `print_job` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `print_job` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `transaction_id` column on the `print_job` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `ticket_id` column on the `print_job` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `printer_device_id` column on the `print_job` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `template_id` column on the `print_job` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `terminal_id` column on the `print_job` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `print_layout_element` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `print_layout_element` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `print_template` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `print_template` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `base_price_card_id` column on the `product` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `product` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `location_id` column on the `product` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `product` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `product_addon` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `product_addon` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `product_distribution_channel` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `product_distribution_channel` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `location_id` column on the `product_distribution_channel` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `product_distribution_channel` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `price_card_id` column on the `product_price` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sale_channel_id` column on the `product_price` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `product_time_slot` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `product_time_slot` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `terminal_id` column on the `reservation` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `reservation_item` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `reservation_item` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `reservation_item_addons` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `reservation_item_addons` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `reservation_item_tax` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `reservation_item_tax` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `tax_type_id` column on the `reservation_item_tax` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `role_menu_access` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `role_menu_access` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `bussiness_unit_role_id` column on the `role_menu_access` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `roles` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `roles` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `sale_channel` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `sale_channel` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `schedule` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `schedule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sale_channel_id` column on the `schedule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `price_card_id` column on the `schedule` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `schedule_capacity_record` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `schedule_capacity_record` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `schedule_price_override` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `schedule_price_override` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `sms_log` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `sms_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `sub_location` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `sub_location` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `sub_location_tax_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `sub_location_tax_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `support_ticket_assignments` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `support_ticket_assignments` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `assigned_by` column on the `support_ticket_assignments` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `usersId` column on the `support_ticket_assignments` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `support_ticket_attachments` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `support_ticket_attachments` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `support_ticket_comments` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `support_ticket_comments` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `support_ticket_tags` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `support_ticket_tags` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `support_tickets` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `support_tickets` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `tax_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `tax_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `terminal` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `terminal` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `terminal_devices` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `terminal_devices` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `ticket` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `ticket` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `ticket` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `ticket_class` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `ticket_class` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `ticket_type` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `ticket_type` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `time_slot_distribution_mapper` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `time_slot_distribution_mapper` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `location_id` column on the `time_slot_distribution_mapper` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `time_slot_distribution_mapper` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `timezone` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `timezone` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `token` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `location_id` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `country_id` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currency_id` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `transaction_master` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `transaction_master` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `terminal_id` column on the `transaction_master` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currency_id` column on the `transaction_master` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `transaction_payment` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `transaction_payment` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `payment_mode_id` column on the `transaction_payment` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currency_id` column on the `transaction_payment` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `user_business_unit_map` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `user_business_unit_map` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `user_expertise_mapper` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `user_expertise_mapper` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `user_location_map` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `user_location_map` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `user_menu_bookmark` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `user_menu_bookmark` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `user_sub_location_map` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `user_sub_location_map` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `users` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `gender_id` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `designation_id` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `employment_typeId` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `venue_capacity` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `venue_capacity` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `venue_capacity` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `location_id` column on the `venue_capacity` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sub_location_id` column on the `venue_capacity` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `voucher_applicability_scope` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sale_channel_id` column on the `voucher_applicability_scope` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `ticket_type_id` column on the `voucher_applicability_scope` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `ticket_class_id` column on the `voucher_applicability_scope` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `free_ticket_type_id` column on the `voucher_value_settings` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `free_ticket_class_id` column on the `voucher_value_settings` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `price_card_id` column on the `wp_product_pricing_rules` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `business_unit_id` column on the `wp_product_pricing_rules` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `sale_channel_id` column on the `wp_product_pricing_rules` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `access_code_id` on the `access_calendar` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `media_id` on the `access_code` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `audit_log` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `business_unit` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `business_unit_role_mapper` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `role_id` on the `business_unit_role_mapper` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `business_unit_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `tax_type_id` on the `business_unit_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `country_id` on the `city` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `country_id` on the `country_denomination` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `designation` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `device_type_id` on the `device` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `distributor_id` on the `distributor_setting` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `distributor_setting` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `sale_channel_id` on the `distributor_setting` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `employment_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `location` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `location_id` on the `location_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `tax_type_id` on the `location_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `rule_id` on the `loyalty_earn_rule_audit_log` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `member_id` on the `loyalty_manual_adjustment` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `admin_id` on the `loyalty_manual_adjustment` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `member_id` on the `loyalty_point_ledger` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `rule_id` on the `loyalty_redemption_rule_audit_log` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `menu_group_id` on the `menus` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `pos_user_id` on the `offers_log` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `organization_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `tax_type_id` on the `organization_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `password_reset_token` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `transaction_id` on the `payment_gateway_log` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `pos_session` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `pos_session` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `pos_session_id` on the `pos_session_balance` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `price_card_id` on the `price_card_class` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `ticket_class_id` on the `price_card_class` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `price_card_class_id` on the `price_card_ticket_types` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `ticket_type_id` on the `price_card_ticket_types` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `print_format_builder` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `template_id` on the `print_layout_element` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `product` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `category_id` on the `product_category` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `product_distribution_channel` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `reservation` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `schedule_id` on the `reservation_item` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `ticket_class_id` on the `reservation_item` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `ticket_type_id` on the `reservation_item` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `reservation_item_id` on the `reservation_item_addons` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `reservation_item_id` on the `reservation_item_tax` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `menu_id` on the `role_menu_access` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `roles` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `schedule` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `time_slots` on the `schedule` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `schedule_capacity_record` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `schedule_capacity_record` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `schedule_id` on the `schedule_capacity_record` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `ticket_class_id` on the `schedule_capacity_record` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `schedule_id` on the `schedule_price_override` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `location_id` on the `sub_location` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `sub_location_id` on the `sub_location_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `tax_type_id` on the `sub_location_tax_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `support_ticket_id` on the `support_ticket_assignments` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `assigned_user_id` on the `support_ticket_assignments` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `support_ticket_id` on the `support_ticket_attachments` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `support_ticket_id` on the `support_ticket_comments` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `support_ticket_comments` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `support_ticket_id` on the `support_ticket_tags` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `support_tickets` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `sub_location_id` on the `terminal` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `terminal_id` on the `terminal_devices` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `device_type_id` on the `terminal_devices` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `device_id` on the `terminal_devices` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `transaction_id` on the `ticket` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `schedule_id` on the `ticket` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `ticket_class` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `ticket_type` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `time_slot_distribution_mapper` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `token` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `token` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `transaction_master` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `payment_mode_id` on the `transaction_master` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `transaction_id` on the `transaction_payment` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `user_business_unit_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `user_business_unit_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `business_unit_id` on the `user_business_unit_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `user_expertise_mapper` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `expertise_id` on the `user_expertise_mapper` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `user_location_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `bu_map_id` on the `user_location_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `location_id` on the `user_location_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `user_menu_bookmark` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `user_id` on the `user_sub_location_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `loc_map_id` on the `user_sub_location_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `sub_location_id` on the `user_sub_location_map` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `role_id` on the `users` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `users` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `ticket_class_id` on the `venue_capacity` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `organization_id` on the `voucher_applicability_scope` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `sale_channel_id` on the `voucher_redemption` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- DropForeignKey
ALTER TABLE "access_calendar" DROP CONSTRAINT "access_calendar_access_code_id_fkey";

-- DropForeignKey
ALTER TABLE "access_calendar" DROP CONSTRAINT "access_calendar_event_rule_id_fkey";

-- DropForeignKey
ALTER TABLE "access_code" DROP CONSTRAINT "access_code_media_id_fkey";

-- DropForeignKey
ALTER TABLE "access_code" DROP CONSTRAINT "access_code_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_user_id_fkey";

-- DropForeignKey
ALTER TABLE "barcode_scan_link" DROP CONSTRAINT "barcode_scan_link_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "barcode_scan_link" DROP CONSTRAINT "barcode_scan_link_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit" DROP CONSTRAINT "business_unit_city_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit" DROP CONSTRAINT "business_unit_country_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit" DROP CONSTRAINT "business_unit_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit" DROP CONSTRAINT "business_unit_timezone_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit_role_mapper" DROP CONSTRAINT "business_unit_role_mapper_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit_role_mapper" DROP CONSTRAINT "business_unit_role_mapper_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit_role_mapper" DROP CONSTRAINT "business_unit_role_mapper_role_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit_tax_type" DROP CONSTRAINT "business_unit_tax_type_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "business_unit_tax_type" DROP CONSTRAINT "business_unit_tax_type_tax_type_id_fkey";

-- DropForeignKey
ALTER TABLE "city" DROP CONSTRAINT "city_country_id_fkey";

-- DropForeignKey
ALTER TABLE "country" DROP CONSTRAINT "country_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "country_denomination" DROP CONSTRAINT "country_denomination_country_id_fkey";

-- DropForeignKey
ALTER TABLE "designation" DROP CONSTRAINT "designation_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "device" DROP CONSTRAINT "device_device_type_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor" DROP CONSTRAINT "distributor_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_distributor_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_sale_channel_id_fkey";

-- DropForeignKey
ALTER TABLE "employment_type" DROP CONSTRAINT "employment_type_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "location" DROP CONSTRAINT "location_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "location" DROP CONSTRAINT "location_city_id_fkey";

-- DropForeignKey
ALTER TABLE "location" DROP CONSTRAINT "location_country_id_fkey";

-- DropForeignKey
ALTER TABLE "location" DROP CONSTRAINT "location_timezone_id_fkey";

-- DropForeignKey
ALTER TABLE "location_tax_type" DROP CONSTRAINT "location_tax_type_location_id_fkey";

-- DropForeignKey
ALTER TABLE "location_tax_type" DROP CONSTRAINT "location_tax_type_tax_type_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_earn_rule" DROP CONSTRAINT "loyalty_earn_rule_tier_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_earn_rule_audit_log" DROP CONSTRAINT "loyalty_earn_rule_audit_log_rule_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_manual_adjustment" DROP CONSTRAINT "loyalty_manual_adjustment_admin_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_manual_adjustment" DROP CONSTRAINT "loyalty_manual_adjustment_member_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_member" DROP CONSTRAINT "loyalty_member_tier_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_point_ledger" DROP CONSTRAINT "loyalty_point_ledger_member_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_point_ledger" DROP CONSTRAINT "loyalty_point_ledger_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_redemption_rule" DROP CONSTRAINT "loyalty_redemption_rule_tier_id_fkey";

-- DropForeignKey
ALTER TABLE "loyalty_redemption_rule_audit_log" DROP CONSTRAINT "loyalty_redemption_rule_audit_log_rule_id_fkey";

-- DropForeignKey
ALTER TABLE "menus" DROP CONSTRAINT "menus_menu_group_id_fkey";

-- DropForeignKey
ALTER TABLE "menus" DROP CONSTRAINT "menus_parent_id_fkey";

-- DropForeignKey
ALTER TABLE "offers_log" DROP CONSTRAINT "offers_log_pos_user_id_fkey";

-- DropForeignKey
ALTER TABLE "organization" DROP CONSTRAINT "organization_city_id_fkey";

-- DropForeignKey
ALTER TABLE "organization" DROP CONSTRAINT "organization_country_id_fkey";

-- DropForeignKey
ALTER TABLE "organization" DROP CONSTRAINT "organization_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "organization" DROP CONSTRAINT "organization_timezone_id_fkey";

-- DropForeignKey
ALTER TABLE "organization_tax_type" DROP CONSTRAINT "organization_tax_type_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "organization_tax_type" DROP CONSTRAINT "organization_tax_type_tax_type_id_fkey";

-- DropForeignKey
ALTER TABLE "password_reset_token" DROP CONSTRAINT "password_reset_token_user_id_fkey";

-- DropForeignKey
ALTER TABLE "payment_gateway_log" DROP CONSTRAINT "payment_gateway_log_payment_id_fkey";

-- DropForeignKey
ALTER TABLE "payment_gateway_log" DROP CONSTRAINT "payment_gateway_log_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session" DROP CONSTRAINT "pos_session_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session" DROP CONSTRAINT "pos_session_location_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session" DROP CONSTRAINT "pos_session_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session" DROP CONSTRAINT "pos_session_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session" DROP CONSTRAINT "pos_session_user_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session_balance" DROP CONSTRAINT "pos_session_balance_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "pos_session_balance" DROP CONSTRAINT "pos_session_balance_pos_session_id_fkey";

-- DropForeignKey
ALTER TABLE "price_card_class" DROP CONSTRAINT "price_card_class_price_card_id_fkey";

-- DropForeignKey
ALTER TABLE "price_card_class" DROP CONSTRAINT "price_card_class_ticket_class_id_fkey";

-- DropForeignKey
ALTER TABLE "price_card_ticket_types" DROP CONSTRAINT "price_card_ticket_types_price_card_class_id_fkey";

-- DropForeignKey
ALTER TABLE "price_card_ticket_types" DROP CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey";

-- DropForeignKey
ALTER TABLE "print_format_builder" DROP CONSTRAINT "print_format_builder_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "print_job" DROP CONSTRAINT "print_job_template_id_fkey";

-- DropForeignKey
ALTER TABLE "print_job" DROP CONSTRAINT "print_job_terminal_id_fkey";

-- DropForeignKey
ALTER TABLE "print_job" DROP CONSTRAINT "print_job_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "print_job" DROP CONSTRAINT "print_job_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "print_layout_element" DROP CONSTRAINT "print_layout_element_template_id_fkey";

-- DropForeignKey
ALTER TABLE "product" DROP CONSTRAINT "product_base_price_card_id_fkey";

-- DropForeignKey
ALTER TABLE "product" DROP CONSTRAINT "product_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "product" DROP CONSTRAINT "product_location_id_fkey";

-- DropForeignKey
ALTER TABLE "product" DROP CONSTRAINT "product_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "product" DROP CONSTRAINT "product_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "product_category" DROP CONSTRAINT "product_category_category_id_fkey";

-- DropForeignKey
ALTER TABLE "product_distribution_channel" DROP CONSTRAINT "product_distribution_channel_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "product_distribution_channel" DROP CONSTRAINT "product_distribution_channel_location_id_fkey";

-- DropForeignKey
ALTER TABLE "product_distribution_channel" DROP CONSTRAINT "product_distribution_channel_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "product_price" DROP CONSTRAINT "product_price_price_card_id_fkey";

-- DropForeignKey
ALTER TABLE "product_price" DROP CONSTRAINT "product_price_sale_channel_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation" DROP CONSTRAINT "reservation_terminal_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation" DROP CONSTRAINT "reservation_user_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation_item" DROP CONSTRAINT "reservation_item_schedule_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation_item" DROP CONSTRAINT "reservation_item_ticket_class_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation_item" DROP CONSTRAINT "reservation_item_ticket_type_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation_item_addons" DROP CONSTRAINT "reservation_item_addons_reservation_item_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation_item_tax" DROP CONSTRAINT "reservation_item_tax_reservation_item_id_fkey";

-- DropForeignKey
ALTER TABLE "reservation_item_tax" DROP CONSTRAINT "reservation_item_tax_tax_type_id_fkey";

-- DropForeignKey
ALTER TABLE "role_menu_access" DROP CONSTRAINT "role_menu_access_bussiness_unit_role_id_fkey";

-- DropForeignKey
ALTER TABLE "role_menu_access" DROP CONSTRAINT "role_menu_access_menu_id_fkey";

-- DropForeignKey
ALTER TABLE "roles" DROP CONSTRAINT "roles_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_price_card_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_sale_channel_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_time_slots_fkey";

-- DropForeignKey
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT "schedule_capacity_record_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT "schedule_capacity_record_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT "schedule_capacity_record_schedule_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT "schedule_capacity_record_ticket_class_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule_price_override" DROP CONSTRAINT "schedule_price_override_schedule_id_fkey";

-- DropForeignKey
ALTER TABLE "sub_location" DROP CONSTRAINT "sub_location_location_id_fkey";

-- DropForeignKey
ALTER TABLE "sub_location_tax_type" DROP CONSTRAINT "sub_location_tax_type_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "sub_location_tax_type" DROP CONSTRAINT "sub_location_tax_type_tax_type_id_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_assignments" DROP CONSTRAINT "support_ticket_assignments_assigned_by_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_assignments" DROP CONSTRAINT "support_ticket_assignments_assigned_user_id_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_assignments" DROP CONSTRAINT "support_ticket_assignments_support_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_assignments" DROP CONSTRAINT "support_ticket_assignments_usersId_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_attachments" DROP CONSTRAINT "support_ticket_attachments_support_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_comments" DROP CONSTRAINT "support_ticket_comments_support_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_comments" DROP CONSTRAINT "support_ticket_comments_user_id_fkey";

-- DropForeignKey
ALTER TABLE "support_ticket_tags" DROP CONSTRAINT "support_ticket_tags_support_ticket_id_fkey";

-- DropForeignKey
ALTER TABLE "support_tickets" DROP CONSTRAINT "support_tickets_user_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal" DROP CONSTRAINT "terminal_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_device_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_device_type_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_terminal_id_fkey";

-- DropForeignKey
ALTER TABLE "ticket" DROP CONSTRAINT "ticket_schedule_id_fkey";

-- DropForeignKey
ALTER TABLE "ticket" DROP CONSTRAINT "ticket_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "ticket" DROP CONSTRAINT "ticket_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "ticket_class" DROP CONSTRAINT "ticket_class_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "ticket_type" DROP CONSTRAINT "ticket_type_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "time_slot_distribution_mapper" DROP CONSTRAINT "time_slot_distribution_mapper_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "time_slot_distribution_mapper" DROP CONSTRAINT "time_slot_distribution_mapper_location_id_fkey";

-- DropForeignKey
ALTER TABLE "time_slot_distribution_mapper" DROP CONSTRAINT "time_slot_distribution_mapper_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_country_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_location_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "token" DROP CONSTRAINT "token_user_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_master" DROP CONSTRAINT "transaction_master_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_master" DROP CONSTRAINT "transaction_master_payment_mode_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_master" DROP CONSTRAINT "transaction_master_terminal_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_master" DROP CONSTRAINT "transaction_master_user_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_payment" DROP CONSTRAINT "transaction_payment_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_payment" DROP CONSTRAINT "transaction_payment_payment_mode_id_fkey";

-- DropForeignKey
ALTER TABLE "transaction_payment" DROP CONSTRAINT "transaction_payment_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "user_business_unit_map" DROP CONSTRAINT "user_business_unit_map_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "user_business_unit_map" DROP CONSTRAINT "user_business_unit_map_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "user_business_unit_map" DROP CONSTRAINT "user_business_unit_map_user_id_fkey";

-- DropForeignKey
ALTER TABLE "user_expertise_mapper" DROP CONSTRAINT "user_expertise_mapper_expertise_id_fkey";

-- DropForeignKey
ALTER TABLE "user_expertise_mapper" DROP CONSTRAINT "user_expertise_mapper_user_id_fkey";

-- DropForeignKey
ALTER TABLE "user_location_map" DROP CONSTRAINT "user_location_map_bu_map_id_fkey";

-- DropForeignKey
ALTER TABLE "user_location_map" DROP CONSTRAINT "user_location_map_location_id_fkey";

-- DropForeignKey
ALTER TABLE "user_location_map" DROP CONSTRAINT "user_location_map_user_id_fkey";

-- DropForeignKey
ALTER TABLE "user_menu_bookmark" DROP CONSTRAINT "user_menu_bookmark_user_id_fkey";

-- DropForeignKey
ALTER TABLE "user_sub_location_map" DROP CONSTRAINT "user_sub_location_map_loc_map_id_fkey";

-- DropForeignKey
ALTER TABLE "user_sub_location_map" DROP CONSTRAINT "user_sub_location_map_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "user_sub_location_map" DROP CONSTRAINT "user_sub_location_map_user_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_designation_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_employment_typeId_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_gender_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_role_id_fkey";

-- DropForeignKey
ALTER TABLE "venue_capacity" DROP CONSTRAINT "venue_capacity_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "venue_capacity" DROP CONSTRAINT "venue_capacity_location_id_fkey";

-- DropForeignKey
ALTER TABLE "venue_capacity" DROP CONSTRAINT "venue_capacity_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "venue_capacity" DROP CONSTRAINT "venue_capacity_ticket_class_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_applicability_scope" DROP CONSTRAINT "voucher_applicability_scope_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_applicability_scope" DROP CONSTRAINT "voucher_applicability_scope_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_applicability_scope" DROP CONSTRAINT "voucher_applicability_scope_sale_channel_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_applicability_scope" DROP CONSTRAINT "voucher_applicability_scope_ticket_class_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_applicability_scope" DROP CONSTRAINT "voucher_applicability_scope_ticket_type_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_redemption" DROP CONSTRAINT "voucher_redemption_sale_channel_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_value_settings" DROP CONSTRAINT "voucher_value_settings_free_ticket_class_id_fkey";

-- DropForeignKey
ALTER TABLE "voucher_value_settings" DROP CONSTRAINT "voucher_value_settings_free_ticket_type_id_fkey";

-- DropForeignKey
ALTER TABLE "wp_product_pricing_rules" DROP CONSTRAINT "wp_product_pricing_rules_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "wp_product_pricing_rules" DROP CONSTRAINT "wp_product_pricing_rules_price_card_id_fkey";

-- DropForeignKey
ALTER TABLE "wp_product_pricing_rules" DROP CONSTRAINT "wp_product_pricing_rules_sale_channel_id_fkey";

-- AlterTable
ALTER TABLE "access_calendar" DROP CONSTRAINT "access_calendar_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "access_code_id",
ADD COLUMN     "access_code_id" INTEGER NOT NULL,
DROP COLUMN "event_rule_id",
ADD COLUMN     "event_rule_id" INTEGER,
ADD CONSTRAINT "access_calendar_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "access_code" DROP CONSTRAINT "access_code_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "media_id",
ADD COLUMN     "media_id" INTEGER NOT NULL,
DROP COLUMN "ticket_id",
ADD COLUMN     "ticket_id" INTEGER,
ADD CONSTRAINT "access_code_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
ADD CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "barcode_scan_link" DROP CONSTRAINT "barcode_scan_link_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "ticket_id",
ADD COLUMN     "ticket_id" INTEGER,
DROP COLUMN "transaction_id",
ADD COLUMN     "transaction_id" INTEGER,
ADD CONSTRAINT "barcode_scan_link_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "bundle" DROP CONSTRAINT "bundle_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "bundle_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "business_unit" DROP CONSTRAINT "business_unit_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "country_id",
ADD COLUMN     "country_id" INTEGER,
DROP COLUMN "city_id",
ADD COLUMN     "city_id" INTEGER,
DROP COLUMN "timezone_id",
ADD COLUMN     "timezone_id" INTEGER,
ADD CONSTRAINT "business_unit_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "business_unit_role_mapper" DROP CONSTRAINT "business_unit_role_mapper_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "role_id",
ADD COLUMN     "role_id" INTEGER NOT NULL,
ADD CONSTRAINT "business_unit_role_mapper_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "business_unit_tax_type" DROP CONSTRAINT "business_unit_tax_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "tax_type_id",
ADD COLUMN     "tax_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "business_unit_tax_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "category" DROP CONSTRAINT "category_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "category_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "city" DROP CONSTRAINT "city_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "country_id",
ADD COLUMN     "country_id" INTEGER NOT NULL,
ADD CONSTRAINT "city_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "country" DROP CONSTRAINT "country_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "currency_id",
ADD COLUMN     "currency_id" INTEGER,
ADD CONSTRAINT "country_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "country_denomination" DROP COLUMN "country_id",
ADD COLUMN     "country_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "currency" DROP CONSTRAINT "currency_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "currency_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "designation" DROP CONSTRAINT "designation_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
ADD CONSTRAINT "designation_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "device" DROP CONSTRAINT "device_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "device_type_id",
ADD COLUMN     "device_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "device_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "device_type" DROP CONSTRAINT "device_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "device_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "distributor" DROP CONSTRAINT "distributor_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER,
ADD CONSTRAINT "distributor_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "distributor_id",
ADD COLUMN     "distributor_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "sale_channel_id",
ADD COLUMN     "sale_channel_id" INTEGER NOT NULL,
ADD CONSTRAINT "distributor_setting_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "email_log" DROP CONSTRAINT "email_log_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "email_log_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "employment_type" DROP CONSTRAINT "employment_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
ADD CONSTRAINT "employment_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "event_rule" DROP CONSTRAINT "event_rule_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "event_rule_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "expertise" DROP CONSTRAINT "expertise_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "expertise_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "genders" DROP CONSTRAINT "genders_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "genders_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "location" DROP CONSTRAINT "location_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "country_id",
ADD COLUMN     "country_id" INTEGER,
DROP COLUMN "city_id",
ADD COLUMN     "city_id" INTEGER,
DROP COLUMN "timezone_id",
ADD COLUMN     "timezone_id" INTEGER,
ADD CONSTRAINT "location_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "location_tax_type" DROP CONSTRAINT "location_tax_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER NOT NULL,
DROP COLUMN "tax_type_id",
ADD COLUMN     "tax_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "location_tax_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_earn_rule" DROP CONSTRAINT "loyalty_earn_rule_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "tier_id",
ADD COLUMN     "tier_id" INTEGER,
ADD CONSTRAINT "loyalty_earn_rule_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_earn_rule_audit_log" DROP CONSTRAINT "loyalty_earn_rule_audit_log_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "rule_id",
ADD COLUMN     "rule_id" INTEGER NOT NULL,
ADD CONSTRAINT "loyalty_earn_rule_audit_log_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_manual_adjustment" DROP CONSTRAINT "loyalty_manual_adjustment_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "member_id",
ADD COLUMN     "member_id" INTEGER NOT NULL,
DROP COLUMN "admin_id",
ADD COLUMN     "admin_id" INTEGER NOT NULL,
ADD CONSTRAINT "loyalty_manual_adjustment_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_member" DROP CONSTRAINT "loyalty_member_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "tier_id",
ADD COLUMN     "tier_id" INTEGER,
ADD CONSTRAINT "loyalty_member_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_point_ledger" DROP CONSTRAINT "loyalty_point_ledger_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "member_id",
ADD COLUMN     "member_id" INTEGER NOT NULL,
DROP COLUMN "transaction_id",
ADD COLUMN     "transaction_id" INTEGER,
ADD CONSTRAINT "loyalty_point_ledger_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_redemption_rule" DROP CONSTRAINT "loyalty_redemption_rule_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "tier_id",
ADD COLUMN     "tier_id" INTEGER,
ADD CONSTRAINT "loyalty_redemption_rule_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_redemption_rule_audit_log" DROP CONSTRAINT "loyalty_redemption_rule_audit_log_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "rule_id",
ADD COLUMN     "rule_id" INTEGER NOT NULL,
ADD CONSTRAINT "loyalty_redemption_rule_audit_log_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "loyalty_tier" DROP CONSTRAINT "loyalty_tier_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "loyalty_tier_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "media_definition" DROP CONSTRAINT "media_definition_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER,
ADD CONSTRAINT "media_definition_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "menu_group" DROP CONSTRAINT "menu_group_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "menu_group_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "menus" DROP CONSTRAINT "menus_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "menu_group_id",
ADD COLUMN     "menu_group_id" INTEGER NOT NULL,
DROP COLUMN "parent_id",
ADD COLUMN     "parent_id" INTEGER,
ADD CONSTRAINT "menus_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "offers_log" DROP COLUMN "pos_user_id",
ADD COLUMN     "pos_user_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "organization" DROP CONSTRAINT "organization_pkey",
ADD COLUMN     "logo_url_dark" TEXT,
ADD COLUMN     "logo_url_light" TEXT,
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "currency_id",
ADD COLUMN     "currency_id" INTEGER,
DROP COLUMN "timezone_id",
ADD COLUMN     "timezone_id" INTEGER,
DROP COLUMN "country_id",
ADD COLUMN     "country_id" INTEGER,
DROP COLUMN "city_id",
ADD COLUMN     "city_id" INTEGER,
ADD CONSTRAINT "organization_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "organization_tax_type" DROP CONSTRAINT "organization_tax_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "tax_type_id",
ADD COLUMN     "tax_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "organization_tax_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "password_reset_token" DROP CONSTRAINT "password_reset_token_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
ADD CONSTRAINT "password_reset_token_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "payment_gateway_log" DROP CONSTRAINT "payment_gateway_log_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "transaction_id",
ADD COLUMN     "transaction_id" INTEGER NOT NULL,
DROP COLUMN "payment_id",
ADD COLUMN     "payment_id" INTEGER,
ADD CONSTRAINT "payment_gateway_log_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "payment_mode" DROP CONSTRAINT "payment_mode_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "payment_mode_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "pos_session" DROP CONSTRAINT "pos_session_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
ADD CONSTRAINT "pos_session_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "pos_session_balance" DROP CONSTRAINT "pos_session_balance_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "pos_session_id",
ADD COLUMN     "pos_session_id" INTEGER NOT NULL,
DROP COLUMN "currency_id",
ADD COLUMN     "currency_id" INTEGER,
ADD CONSTRAINT "pos_session_balance_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "price_card" DROP CONSTRAINT "price_card_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "price_card_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "price_card_class" DROP CONSTRAINT "price_card_class_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "price_card_id",
ADD COLUMN     "price_card_id" INTEGER NOT NULL,
DROP COLUMN "ticket_class_id",
ADD COLUMN     "ticket_class_id" INTEGER NOT NULL,
ADD CONSTRAINT "price_card_class_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "price_card_ticket_types" DROP CONSTRAINT "price_card_ticket_types_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "price_card_class_id",
ADD COLUMN     "price_card_class_id" INTEGER NOT NULL,
DROP COLUMN "ticket_type_id",
ADD COLUMN     "ticket_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "price_card_ticket_types_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "print_format_builder" DROP CONSTRAINT "print_format_builder_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
ADD CONSTRAINT "print_format_builder_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "print_job" DROP CONSTRAINT "print_job_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "transaction_id",
ADD COLUMN     "transaction_id" INTEGER,
DROP COLUMN "ticket_id",
ADD COLUMN     "ticket_id" INTEGER,
DROP COLUMN "printer_device_id",
ADD COLUMN     "printer_device_id" INTEGER,
DROP COLUMN "template_id",
ADD COLUMN     "template_id" INTEGER,
DROP COLUMN "terminal_id",
ADD COLUMN     "terminal_id" INTEGER,
ADD CONSTRAINT "print_job_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "print_layout_element" DROP CONSTRAINT "print_layout_element_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "template_id",
ADD COLUMN     "template_id" INTEGER NOT NULL,
ADD CONSTRAINT "print_layout_element_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "print_template" DROP CONSTRAINT "print_template_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "print_template_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "product" DROP COLUMN "base_price_card_id",
ADD COLUMN     "base_price_card_id" INTEGER,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "product_addon" DROP CONSTRAINT "product_addon_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "product_addon_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "product_category" DROP COLUMN "category_id",
ADD COLUMN     "category_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "product_distribution_channel" DROP CONSTRAINT "product_distribution_channel_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
ADD CONSTRAINT "product_distribution_channel_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "product_price" DROP COLUMN "price_card_id",
ADD COLUMN     "price_card_id" INTEGER,
DROP COLUMN "sale_channel_id",
ADD COLUMN     "sale_channel_id" INTEGER;

-- AlterTable
ALTER TABLE "product_time_slot" DROP CONSTRAINT "product_time_slot_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "product_time_slot_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "reservation" DROP COLUMN "terminal_id",
ADD COLUMN     "terminal_id" INTEGER,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "reservation_item" DROP CONSTRAINT "reservation_item_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "schedule_id",
ADD COLUMN     "schedule_id" INTEGER NOT NULL,
DROP COLUMN "ticket_class_id",
ADD COLUMN     "ticket_class_id" INTEGER NOT NULL,
DROP COLUMN "ticket_type_id",
ADD COLUMN     "ticket_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "reservation_item_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "reservation_item_addons" DROP CONSTRAINT "reservation_item_addons_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "reservation_item_id",
ADD COLUMN     "reservation_item_id" INTEGER NOT NULL,
ADD CONSTRAINT "reservation_item_addons_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "reservation_item_tax" DROP CONSTRAINT "reservation_item_tax_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "reservation_item_id",
ADD COLUMN     "reservation_item_id" INTEGER NOT NULL,
DROP COLUMN "tax_type_id",
ADD COLUMN     "tax_type_id" INTEGER,
ADD CONSTRAINT "reservation_item_tax_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "role_menu_access" DROP CONSTRAINT "role_menu_access_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "bussiness_unit_role_id",
ADD COLUMN     "bussiness_unit_role_id" INTEGER,
DROP COLUMN "menu_id",
ADD COLUMN     "menu_id" INTEGER NOT NULL,
ADD CONSTRAINT "role_menu_access_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "roles" DROP CONSTRAINT "roles_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
ADD CONSTRAINT "roles_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "sale_channel" DROP CONSTRAINT "sale_channel_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "sale_channel_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "sale_channel_id",
ADD COLUMN     "sale_channel_id" INTEGER,
DROP COLUMN "time_slots",
ADD COLUMN     "time_slots" INTEGER NOT NULL,
DROP COLUMN "price_card_id",
ADD COLUMN     "price_card_id" INTEGER,
ADD CONSTRAINT "schedule_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT "schedule_capacity_record_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "schedule_id",
ADD COLUMN     "schedule_id" INTEGER NOT NULL,
DROP COLUMN "ticket_class_id",
ADD COLUMN     "ticket_class_id" INTEGER NOT NULL,
ADD CONSTRAINT "schedule_capacity_record_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "schedule_price_override" DROP CONSTRAINT "schedule_price_override_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "schedule_id",
ADD COLUMN     "schedule_id" INTEGER NOT NULL,
ADD CONSTRAINT "schedule_price_override_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "sms_log" DROP CONSTRAINT "sms_log_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "sms_log_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "sub_location" DROP CONSTRAINT "sub_location_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER NOT NULL,
ADD CONSTRAINT "sub_location_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "sub_location_tax_type" DROP CONSTRAINT "sub_location_tax_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER NOT NULL,
DROP COLUMN "tax_type_id",
ADD COLUMN     "tax_type_id" INTEGER NOT NULL,
ADD CONSTRAINT "sub_location_tax_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "support_ticket_assignments" DROP CONSTRAINT "support_ticket_assignments_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "support_ticket_id",
ADD COLUMN     "support_ticket_id" INTEGER NOT NULL,
DROP COLUMN "assigned_user_id",
ADD COLUMN     "assigned_user_id" INTEGER NOT NULL,
DROP COLUMN "assigned_by",
ADD COLUMN     "assigned_by" INTEGER,
DROP COLUMN "usersId",
ADD COLUMN     "usersId" INTEGER,
ADD CONSTRAINT "support_ticket_assignments_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "support_ticket_attachments" DROP CONSTRAINT "support_ticket_attachments_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "support_ticket_id",
ADD COLUMN     "support_ticket_id" INTEGER NOT NULL,
ADD CONSTRAINT "support_ticket_attachments_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "support_ticket_comments" DROP CONSTRAINT "support_ticket_comments_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "support_ticket_id",
ADD COLUMN     "support_ticket_id" INTEGER NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
ADD CONSTRAINT "support_ticket_comments_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "support_ticket_tags" DROP CONSTRAINT "support_ticket_tags_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "support_ticket_id",
ADD COLUMN     "support_ticket_id" INTEGER NOT NULL,
ADD CONSTRAINT "support_ticket_tags_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "support_tickets" DROP CONSTRAINT "support_tickets_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
ADD CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "tax_type" DROP CONSTRAINT "tax_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "tax_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "terminal" DROP CONSTRAINT "terminal_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER NOT NULL,
ADD CONSTRAINT "terminal_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "terminal_id",
ADD COLUMN     "terminal_id" INTEGER NOT NULL,
DROP COLUMN "device_type_id",
ADD COLUMN     "device_type_id" INTEGER NOT NULL,
DROP COLUMN "device_id",
ADD COLUMN     "device_id" INTEGER NOT NULL,
ADD CONSTRAINT "terminal_devices_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "ticket" DROP CONSTRAINT "ticket_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "transaction_id",
ADD COLUMN     "transaction_id" INTEGER NOT NULL,
DROP COLUMN "schedule_id",
ADD COLUMN     "schedule_id" INTEGER NOT NULL,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
ADD CONSTRAINT "ticket_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "ticket_class" DROP CONSTRAINT "ticket_class_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
ADD CONSTRAINT "ticket_class_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "ticket_type" DROP CONSTRAINT "ticket_type_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
ADD CONSTRAINT "ticket_type_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "time_slot_distribution_mapper" DROP CONSTRAINT "time_slot_distribution_mapper_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
ADD CONSTRAINT "time_slot_distribution_mapper_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "timezone" DROP CONSTRAINT "timezone_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "timezone_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "token" DROP CONSTRAINT "token_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
DROP COLUMN "country_id",
ADD COLUMN     "country_id" INTEGER,
DROP COLUMN "currency_id",
ADD COLUMN     "currency_id" INTEGER,
ADD CONSTRAINT "token_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "transaction_master" DROP CONSTRAINT "transaction_master_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "payment_mode_id",
ADD COLUMN     "payment_mode_id" INTEGER NOT NULL,
DROP COLUMN "terminal_id",
ADD COLUMN     "terminal_id" INTEGER,
DROP COLUMN "currency_id",
ADD COLUMN     "currency_id" INTEGER,
ADD CONSTRAINT "transaction_master_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "transaction_payment" DROP CONSTRAINT "transaction_payment_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "transaction_id",
ADD COLUMN     "transaction_id" INTEGER NOT NULL,
DROP COLUMN "payment_mode_id",
ADD COLUMN     "payment_mode_id" INTEGER,
DROP COLUMN "currency_id",
ADD COLUMN     "currency_id" INTEGER,
ADD CONSTRAINT "transaction_payment_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "user_business_unit_map" DROP CONSTRAINT "user_business_unit_map_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
ADD CONSTRAINT "user_business_unit_map_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "user_expertise_mapper" DROP CONSTRAINT "user_expertise_mapper_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "expertise_id",
ADD COLUMN     "expertise_id" INTEGER NOT NULL,
ADD CONSTRAINT "user_expertise_mapper_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "user_location_map" DROP CONSTRAINT "user_location_map_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "bu_map_id",
ADD COLUMN     "bu_map_id" INTEGER NOT NULL,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER NOT NULL,
ADD CONSTRAINT "user_location_map_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "user_menu_bookmark" DROP CONSTRAINT "user_menu_bookmark_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
ADD CONSTRAINT "user_menu_bookmark_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "user_sub_location_map" DROP CONSTRAINT "user_sub_location_map_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "user_id",
ADD COLUMN     "user_id" INTEGER NOT NULL,
DROP COLUMN "loc_map_id",
ADD COLUMN     "loc_map_id" INTEGER NOT NULL,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER NOT NULL,
ADD CONSTRAINT "user_sub_location_map_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "users" DROP CONSTRAINT "users_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "gender_id",
ADD COLUMN     "gender_id" INTEGER,
DROP COLUMN "role_id",
ADD COLUMN     "role_id" INTEGER NOT NULL,
DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "designation_id",
ADD COLUMN     "designation_id" INTEGER,
DROP COLUMN "employment_typeId",
ADD COLUMN     "employment_typeId" INTEGER,
ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "venue_capacity" DROP CONSTRAINT "venue_capacity_pkey",
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "location_id",
ADD COLUMN     "location_id" INTEGER,
DROP COLUMN "sub_location_id",
ADD COLUMN     "sub_location_id" INTEGER,
DROP COLUMN "ticket_class_id",
ADD COLUMN     "ticket_class_id" INTEGER NOT NULL,
ADD CONSTRAINT "venue_capacity_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "voucher_applicability_scope" DROP COLUMN "organization_id",
ADD COLUMN     "organization_id" INTEGER NOT NULL,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "sale_channel_id",
ADD COLUMN     "sale_channel_id" INTEGER,
DROP COLUMN "ticket_type_id",
ADD COLUMN     "ticket_type_id" INTEGER,
DROP COLUMN "ticket_class_id",
ADD COLUMN     "ticket_class_id" INTEGER;

-- AlterTable
ALTER TABLE "voucher_redemption" DROP COLUMN "sale_channel_id",
ADD COLUMN     "sale_channel_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "voucher_value_settings" DROP COLUMN "free_ticket_type_id",
ADD COLUMN     "free_ticket_type_id" INTEGER,
DROP COLUMN "free_ticket_class_id",
ADD COLUMN     "free_ticket_class_id" INTEGER;

-- AlterTable
ALTER TABLE "wp_product_pricing_rules" DROP COLUMN "price_card_id",
ADD COLUMN     "price_card_id" INTEGER,
DROP COLUMN "business_unit_id",
ADD COLUMN     "business_unit_id" INTEGER,
DROP COLUMN "sale_channel_id",
ADD COLUMN     "sale_channel_id" INTEGER;

-- CreateIndex
CREATE INDEX "access_code_media_id_idx" ON "access_code"("media_id");

-- CreateIndex
CREATE INDEX "access_code_ticket_id_idx" ON "access_code"("ticket_id");

-- CreateIndex
CREATE UNIQUE INDEX "business_unit_role_mapper_business_unit_id_organization_id__key" ON "business_unit_role_mapper"("business_unit_id", "organization_id", "role_id");

-- CreateIndex
CREATE UNIQUE INDEX "designation_organization_id_name_is_deleted_key" ON "designation"("organization_id", "name", "is_deleted");

-- CreateIndex
CREATE INDEX "distributor_setting_business_unit_id_idx" ON "distributor_setting"("business_unit_id");

-- CreateIndex
CREATE INDEX "distributor_setting_sale_channel_id_idx" ON "distributor_setting"("sale_channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "distributor_setting_distributor_id_business_unit_id_product_key" ON "distributor_setting"("distributor_id", "business_unit_id", "product_id", "sale_channel_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "employment_type_organization_id_name_is_deleted_key" ON "employment_type"("organization_id", "name", "is_deleted");

-- CreateIndex
CREATE INDEX "loyalty_earn_rule_audit_log_rule_id_idx" ON "loyalty_earn_rule_audit_log"("rule_id");

-- CreateIndex
CREATE INDEX "loyalty_redemption_rule_audit_log_rule_id_idx" ON "loyalty_redemption_rule_audit_log"("rule_id");

-- CreateIndex
CREATE INDEX "media_definition_organization_id_idx" ON "media_definition"("organization_id");

-- CreateIndex
CREATE INDEX "password_reset_token_user_id_idx" ON "password_reset_token"("user_id");

-- CreateIndex
CREATE INDEX "print_format_builder_organization_id_idx" ON "print_format_builder"("organization_id");

-- CreateIndex
CREATE INDEX "print_format_builder_business_unit_id_idx" ON "print_format_builder"("business_unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_category_product_id_category_id_key" ON "product_category"("product_id", "category_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_price_product_id_sale_channel_id_is_deleted_key" ON "product_price"("product_id", "sale_channel_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_item_reservation_id_schedule_id_product_id_tick_key" ON "reservation_item"("reservation_id", "schedule_id", "product_id", "ticket_class_id", "ticket_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_item_addons_reservation_item_id_addon_id_key" ON "reservation_item_addons"("reservation_item_id", "addon_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_item_tax_reservation_item_id_tax_type_id_key" ON "reservation_item_tax"("reservation_item_id", "tax_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_menu_access_bussiness_unit_role_id_menu_id_is_deleted_key" ON "role_menu_access"("bussiness_unit_role_id", "menu_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_organization_id_is_deleted_key" ON "roles"("name", "organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "terminal_sub_location_id_idx" ON "terminal"("sub_location_id");

-- CreateIndex
CREATE INDEX "terminal_devices_terminal_id_idx" ON "terminal_devices"("terminal_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_class_name_organization_id_is_deleted_key" ON "ticket_class"("name", "organization_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_type_name_organization_id_is_deleted_key" ON "ticket_type"("name", "organization_id", "is_deleted");

-- CreateIndex
CREATE INDEX "token_user_id_idx" ON "token"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_business_unit_map_user_id_organization_id_business_uni_key" ON "user_business_unit_map"("user_id", "organization_id", "business_unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_expertise_mapper_user_id_expertise_id_is_deleted_key" ON "user_expertise_mapper"("user_id", "expertise_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "user_location_map_user_id_bu_map_id_location_id_key" ON "user_location_map"("user_id", "bu_map_id", "location_id");

-- CreateIndex
CREATE INDEX "user_menu_bookmark_user_id_idx" ON "user_menu_bookmark"("user_id");

-- CreateIndex
CREATE INDEX "user_menu_bookmark_user_id_sort_order_idx" ON "user_menu_bookmark"("user_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "user_menu_bookmark_user_id_menu_path_key" ON "user_menu_bookmark"("user_id", "menu_path");

-- CreateIndex
CREATE UNIQUE INDEX "user_sub_location_map_user_id_loc_map_id_sub_location_id_key" ON "user_sub_location_map"("user_id", "loc_map_id", "sub_location_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_organization_id_is_deleted_key" ON "users"("username", "organization_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "venue_capacity_venue_type_business_unit_id_location_id_sub__key" ON "venue_capacity"("venue_type", "business_unit_id", "location_id", "sub_location_id", "ticket_class_id", "is_deleted");

-- AddForeignKey
ALTER TABLE "country" ADD CONSTRAINT "country_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "country_denomination" ADD CONSTRAINT "country_denomination_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "city" ADD CONSTRAINT "city_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_tags" ADD CONSTRAINT "support_ticket_tags_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_attachments" ADD CONSTRAINT "support_ticket_attachments_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_usersId_fkey" FOREIGN KEY ("usersId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_member" ADD CONSTRAINT "loyalty_member_tier_id_fkey" FOREIGN KEY ("tier_id") REFERENCES "loyalty_tier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_earn_rule" ADD CONSTRAINT "loyalty_earn_rule_tier_id_fkey" FOREIGN KEY ("tier_id") REFERENCES "loyalty_tier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_redemption_rule" ADD CONSTRAINT "loyalty_redemption_rule_tier_id_fkey" FOREIGN KEY ("tier_id") REFERENCES "loyalty_tier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_point_ledger" ADD CONSTRAINT "loyalty_point_ledger_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "loyalty_member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_point_ledger" ADD CONSTRAINT "loyalty_point_ledger_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_earn_rule_audit_log" ADD CONSTRAINT "loyalty_earn_rule_audit_log_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "loyalty_earn_rule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_redemption_rule_audit_log" ADD CONSTRAINT "loyalty_redemption_rule_audit_log_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "loyalty_redemption_rule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_manual_adjustment" ADD CONSTRAINT "loyalty_manual_adjustment_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "loyalty_member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_manual_adjustment" ADD CONSTRAINT "loyalty_manual_adjustment_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_expertise_mapper" ADD CONSTRAINT "user_expertise_mapper_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_expertise_mapper" ADD CONSTRAINT "user_expertise_mapper_expertise_id_fkey" FOREIGN KEY ("expertise_id") REFERENCES "expertise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designation" ADD CONSTRAINT "designation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_type" ADD CONSTRAINT "employment_type_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_gender_id_fkey" FOREIGN KEY ("gender_id") REFERENCES "genders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_designation_id_fkey" FOREIGN KEY ("designation_id") REFERENCES "designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_employment_typeId_fkey" FOREIGN KEY ("employment_typeId") REFERENCES "employment_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_token" ADD CONSTRAINT "password_reset_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_unit_map" ADD CONSTRAINT "user_business_unit_map_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_unit_map" ADD CONSTRAINT "user_business_unit_map_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_unit_map" ADD CONSTRAINT "user_business_unit_map_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_location_map" ADD CONSTRAINT "user_location_map_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_location_map" ADD CONSTRAINT "user_location_map_bu_map_id_fkey" FOREIGN KEY ("bu_map_id") REFERENCES "user_business_unit_map"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_location_map" ADD CONSTRAINT "user_location_map_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sub_location_map" ADD CONSTRAINT "user_sub_location_map_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sub_location_map" ADD CONSTRAINT "user_sub_location_map_loc_map_id_fkey" FOREIGN KEY ("loc_map_id") REFERENCES "user_location_map"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sub_location_map" ADD CONSTRAINT "user_sub_location_map_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_role_mapper" ADD CONSTRAINT "business_unit_role_mapper_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_role_mapper" ADD CONSTRAINT "business_unit_role_mapper_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_role_mapper" ADD CONSTRAINT "business_unit_role_mapper_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menus" ADD CONSTRAINT "menus_menu_group_id_fkey" FOREIGN KEY ("menu_group_id") REFERENCES "menu_group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menus" ADD CONSTRAINT "menus_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "menus"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_menu_bookmark" ADD CONSTRAINT "user_menu_bookmark_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_menu_access" ADD CONSTRAINT "role_menu_access_bussiness_unit_role_id_fkey" FOREIGN KEY ("bussiness_unit_role_id") REFERENCES "business_unit_role_mapper"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_menu_access" ADD CONSTRAINT "role_menu_access_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_location" ADD CONSTRAINT "sub_location_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tax_type" ADD CONSTRAINT "organization_tax_type_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tax_type" ADD CONSTRAINT "organization_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_tax_type" ADD CONSTRAINT "business_unit_tax_type_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_tax_type" ADD CONSTRAINT "business_unit_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_tax_type" ADD CONSTRAINT "location_tax_type_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_tax_type" ADD CONSTRAINT "location_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_location_tax_type" ADD CONSTRAINT "sub_location_tax_type_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_location_tax_type" ADD CONSTRAINT "sub_location_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_class" ADD CONSTRAINT "ticket_class_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_class" ADD CONSTRAINT "price_card_class_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_class" ADD CONSTRAINT "price_card_class_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_ticket_types" ADD CONSTRAINT "price_card_ticket_types_price_card_class_id_fkey" FOREIGN KEY ("price_card_class_id") REFERENCES "price_card_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_ticket_types" ADD CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_time_slots_fkey" FOREIGN KEY ("time_slots") REFERENCES "product_time_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_price_override" ADD CONSTRAINT "schedule_price_override_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_base_price_card_id_fkey" FOREIGN KEY ("base_price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_tax" ADD CONSTRAINT "reservation_item_tax_reservation_item_id_fkey" FOREIGN KEY ("reservation_item_id") REFERENCES "reservation_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_tax" ADD CONSTRAINT "reservation_item_tax_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_addons" ADD CONSTRAINT "reservation_item_addons_reservation_item_id_fkey" FOREIGN KEY ("reservation_item_id") REFERENCES "reservation_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_format_builder" ADD CONSTRAINT "print_format_builder_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_payment_mode_id_fkey" FOREIGN KEY ("payment_mode_id") REFERENCES "payment_mode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_payment" ADD CONSTRAINT "transaction_payment_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_payment" ADD CONSTRAINT "transaction_payment_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_payment" ADD CONSTRAINT "transaction_payment_payment_mode_id_fkey" FOREIGN KEY ("payment_mode_id") REFERENCES "payment_mode"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_gateway_log" ADD CONSTRAINT "payment_gateway_log_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_gateway_log" ADD CONSTRAINT "payment_gateway_log_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "transaction_payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_code" ADD CONSTRAINT "access_code_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media_definition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_code" ADD CONSTRAINT "access_code_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_calendar" ADD CONSTRAINT "access_calendar_access_code_id_fkey" FOREIGN KEY ("access_code_id") REFERENCES "access_code"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_calendar" ADD CONSTRAINT "access_calendar_event_rule_id_fkey" FOREIGN KEY ("event_rule_id") REFERENCES "event_rule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_device_type_id_fkey" FOREIGN KEY ("device_type_id") REFERENCES "device_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_devices" ADD CONSTRAINT "terminal_devices_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_devices" ADD CONSTRAINT "terminal_devices_device_type_id_fkey" FOREIGN KEY ("device_type_id") REFERENCES "device_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_devices" ADD CONSTRAINT "terminal_devices_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_layout_element" ADD CONSTRAINT "print_layout_element_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "print_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "print_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barcode_scan_link" ADD CONSTRAINT "barcode_scan_link_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barcode_scan_link" ADD CONSTRAINT "barcode_scan_link_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor" ADD CONSTRAINT "distributor_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_distributor_id_fkey" FOREIGN KEY ("distributor_id") REFERENCES "distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_value_settings" ADD CONSTRAINT "voucher_value_settings_free_ticket_type_id_fkey" FOREIGN KEY ("free_ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_value_settings" ADD CONSTRAINT "voucher_value_settings_free_ticket_class_id_fkey" FOREIGN KEY ("free_ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_redemption" ADD CONSTRAINT "voucher_redemption_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers_log" ADD CONSTRAINT "offers_log_pos_user_id_fkey" FOREIGN KEY ("pos_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session_balance" ADD CONSTRAINT "pos_session_balance_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "pos_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session_balance" ADD CONSTRAINT "pos_session_balance_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;
