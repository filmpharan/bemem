-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SpecialEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "venueName" TEXT NOT NULL,
    "district" TEXT NOT NULL DEFAULT '',
    "province" TEXT NOT NULL,
    "lat" REAL,
    "lng" REAL,
    "lineup" TEXT NOT NULL,
    "dailyLineup" TEXT NOT NULL DEFAULT '[]',
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_SpecialEvent" ("coverImageUrl", "createdAt", "description", "endDate", "id", "lineup", "province", "startDate", "title", "venueName") SELECT "coverImageUrl", "createdAt", "description", "endDate", "id", "lineup", "province", "startDate", "title", "venueName" FROM "SpecialEvent";
DROP TABLE "SpecialEvent";
ALTER TABLE "new_SpecialEvent" RENAME TO "SpecialEvent";
CREATE INDEX "SpecialEvent_startDate_idx" ON "SpecialEvent"("startDate");
CREATE INDEX "SpecialEvent_province_idx" ON "SpecialEvent"("province");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
