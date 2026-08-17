-- CreateTable
CREATE TABLE "MonitoredAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "label" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "viralMultiplierOverride" REAL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Hotspot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceId" TEXT,
    "isReal" BOOLEAN NOT NULL DEFAULT true,
    "relevance" INTEGER NOT NULL DEFAULT 0,
    "relevanceReason" TEXT,
    "keywordMentioned" BOOLEAN,
    "importance" TEXT NOT NULL DEFAULT 'low',
    "summary" TEXT,
    "viewCount" INTEGER,
    "likeCount" INTEGER,
    "retweetCount" INTEGER,
    "replyCount" INTEGER,
    "commentCount" INTEGER,
    "quoteCount" INTEGER,
    "danmakuCount" INTEGER,
    "authorName" TEXT,
    "authorUsername" TEXT,
    "authorAvatar" TEXT,
    "authorFollowers" INTEGER,
    "authorVerified" BOOLEAN,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "keywordId" TEXT,
    "category" TEXT,
    "region" TEXT,
    "sourceTier" TEXT,
    "qualityScore" REAL,
    "isCurated" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT,
    "clusterKey" TEXT,
    "isClusterMain" BOOLEAN NOT NULL DEFAULT true,
    "biliCategory" TEXT,
    "biliTags" TEXT,
    "favoritesCount" INTEGER,
    "media" TEXT,
    "engagementScore" REAL,
    "isViral" BOOLEAN NOT NULL DEFAULT false,
    "viralReason" TEXT,
    "rewrittenContent" TEXT,
    "rewriteStatus" TEXT,
    FOREIGN KEY ("keywordId") REFERENCES "Keyword" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Hotspot" ("authorAvatar", "authorFollowers", "authorName", "authorUsername", "authorVerified", "biliCategory", "biliTags", "category", "clusterKey", "commentCount", "content", "createdAt", "danmakuCount", "favoritesCount", "id", "importance", "isClusterMain", "isCurated", "isReal", "keywordId", "keywordMentioned", "likeCount", "publishedAt", "qualityScore", "quoteCount", "region", "relevance", "relevanceReason", "replyCount", "retweetCount", "source", "sourceId", "sourceTier", "summary", "tags", "title", "url", "viewCount") SELECT "authorAvatar", "authorFollowers", "authorName", "authorUsername", "authorVerified", "biliCategory", "biliTags", "category", "clusterKey", "commentCount", "content", "createdAt", "danmakuCount", "favoritesCount", "id", "importance", "isClusterMain", "isCurated", "isReal", "keywordId", "keywordMentioned", "likeCount", "publishedAt", "qualityScore", "quoteCount", "region", "relevance", "relevanceReason", "replyCount", "retweetCount", "source", "sourceId", "sourceTier", "summary", "tags", "title", "url", "viewCount" FROM "Hotspot";
DROP TABLE "Hotspot";
ALTER TABLE "new_Hotspot" RENAME TO "Hotspot";
CREATE UNIQUE INDEX "Hotspot_url_source_key" ON "Hotspot"("url" ASC, "source" ASC);
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "MonitoredAccount_platform_handle_key" ON "MonitoredAccount"("platform" ASC, "handle" ASC);

