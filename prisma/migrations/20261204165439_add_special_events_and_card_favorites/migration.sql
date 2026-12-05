-- CreateTable
CREATE TABLE "SpecialEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "venueName" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "lineup" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "CardFavorite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CardFavorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SpecialEvent_startDate_idx" ON "SpecialEvent"("startDate");

-- CreateIndex
CREATE INDEX "SpecialEvent_province_idx" ON "SpecialEvent"("province");

-- CreateIndex
CREATE INDEX "CardFavorite_userId_idx" ON "CardFavorite"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CardFavorite_userId_targetType_targetId_key" ON "CardFavorite"("userId", "targetType", "targetId");
