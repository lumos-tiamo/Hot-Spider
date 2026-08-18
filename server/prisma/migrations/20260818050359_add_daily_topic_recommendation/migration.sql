-- CreateTable
CREATE TABLE "DailyTopicRecommendation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyTopicRecommendation_date_key" ON "DailyTopicRecommendation"("date");
