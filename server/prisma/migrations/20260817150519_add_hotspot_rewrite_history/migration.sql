-- CreateTable
CREATE TABLE "HotspotRewrite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hotspotId" TEXT NOT NULL,
    "rewrittenContent" TEXT,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "style" TEXT,
    "targetLanguage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HotspotRewrite_hotspotId_fkey" FOREIGN KEY ("hotspotId") REFERENCES "Hotspot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "HotspotRewrite_hotspotId_createdAt_idx" ON "HotspotRewrite"("hotspotId", "createdAt");
