-- CreateTable
CREATE TABLE "AccountContentProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "patterns" TEXT NOT NULL,
    "sourceCount" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "generatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountContentProfile_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "MonitoredAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AccountContentProfile_accountId_key" ON "AccountContentProfile"("accountId");
