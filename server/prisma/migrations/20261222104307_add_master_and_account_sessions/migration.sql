-- CreateTable
CREATE TABLE "MasterSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token_hash" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_activity_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" DATETIME
);

-- CreateTable
CREATE TABLE "AccountSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "master_session_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_activity_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" DATETIME NOT NULL,
    "absolute_expires_at" DATETIME NOT NULL,
    "revoked_at" DATETIME,
    CONSTRAINT "AccountSession_master_session_id_fkey" FOREIGN KEY ("master_session_id") REFERENCES "MasterSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccountSession_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "MasterSession_token_hash_key" ON "MasterSession"("token_hash");

-- CreateIndex
CREATE INDEX "AccountSession_master_session_id_idx" ON "AccountSession"("master_session_id");

-- CreateIndex
CREATE INDEX "AccountSession_user_id_idx" ON "AccountSession"("user_id");

-- CreateIndex
CREATE INDEX "AccountSession_expires_at_idx" ON "AccountSession"("expires_at");

-- CreateIndex
CREATE INDEX "AccountSession_absolute_expires_at_idx" ON "AccountSession"("absolute_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "AccountSession_master_session_id_user_id_key" ON "AccountSession"("master_session_id", "user_id");
