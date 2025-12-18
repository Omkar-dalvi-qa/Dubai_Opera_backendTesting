-- Add check constraints to prevent negative capacity values
-- This ensures data integrity and prevents overbooking scenarios

-- Constraint to prevent negative remaining capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_remaining_capacity_non_negative"
CHECK ("remaining_capacity" >= 0);

-- Constraint to prevent negative reserved capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_reserved_capacity_non_negative"
CHECK ("reserved_capacity" >= 0);

-- Constraint to prevent negative sold capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_sold_capacity_non_negative"
CHECK ("sold_capacity" >= 0);
