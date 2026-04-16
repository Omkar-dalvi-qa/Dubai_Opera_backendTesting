-- Ensure emaar_pass_auth.user_id is unique when present (nullable unique allowed)
CREATE UNIQUE INDEX IF NOT EXISTS "emaar_pass_auth_user_id_key" ON "emaar_pass_auth"("user_id");

