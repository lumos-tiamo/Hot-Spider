-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PlatformRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sourceNote" TEXT,
    "sourceTier" TEXT NOT NULL DEFAULT 'secondary',
    "sourceUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PlatformRule" ("body", "category", "createdAt", "id", "platform", "sourceNote", "title", "updatedAt") SELECT "body", "category", "createdAt", "id", "platform", "sourceNote", "title", "updatedAt" FROM "PlatformRule";
DROP TABLE "PlatformRule";
ALTER TABLE "new_PlatformRule" RENAME TO "PlatformRule";
CREATE UNIQUE INDEX "PlatformRule_platform_category_title_key" ON "PlatformRule"("platform", "category", "title");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
