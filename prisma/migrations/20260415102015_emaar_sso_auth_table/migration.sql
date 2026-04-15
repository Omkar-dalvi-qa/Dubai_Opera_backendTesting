-- CreateTable
CREATE TABLE "emaar_pass_auth" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "emaar_pass_global_id" VARCHAR(128),
    "email" TEXT,
    "phone_number" TEXT,
    "first_name" TEXT,
    "last_name" TEXT,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "token_type" VARCHAR(32),
    "expires_in" INTEGER,
    "expires_at" TIMESTAMP(3),
    "id_token_claims" JSONB,
    "profile" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emaar_pass_auth_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "emaar_pass_auth_user_id_idx" ON "emaar_pass_auth"("user_id");

-- CreateIndex
CREATE INDEX "emaar_pass_auth_emaar_pass_global_id_idx" ON "emaar_pass_auth"("emaar_pass_global_id");

-- CreateIndex
CREATE UNIQUE INDEX "emaar_pass_auth_user_id_key" ON "emaar_pass_auth"("user_id");

-- AddForeignKey
ALTER TABLE "emaar_pass_auth" ADD CONSTRAINT "emaar_pass_auth_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
