-- DropIndex
DROP INDEX IF EXISTS "ticket_class_name_organization_id_is_deleted_key";

-- CreateIndex (partial unique indexes)
CREATE UNIQUE INDEX unique_ticket_class_active
ON ticket_class (organization_id, name)
WHERE is_deleted = false;
