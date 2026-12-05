-- AlterTable
ALTER TABLE "Event" ADD COLUMN "organizer" TEXT;

-- AlterTable
ALTER TABLE "SpecialEvent" ADD COLUMN "organizer" TEXT;

-- CreateTable
CREATE TABLE "EventReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "eventId" TEXT,
    "specialEventId" TEXT,
    "taggedArtistIds" TEXT NOT NULL DEFAULT '[]',
    "venueName" TEXT NOT NULL,
    "venueId" TEXT,
    "organizerTag" TEXT,
    "rating" INTEGER NOT NULL,
    "artistVibeTags" TEXT NOT NULL DEFAULT '[]',
    "venueVibeTags" TEXT NOT NULL DEFAULT '[]',
    "comment" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EventReview_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EventReview_specialEventId_fkey" FOREIGN KEY ("specialEventId") REFERENCES "SpecialEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EventReview_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "EventReview_userId_idx" ON "EventReview"("userId");

-- CreateIndex
CREATE INDEX "EventReview_eventId_idx" ON "EventReview"("eventId");

-- CreateIndex
CREATE INDEX "EventReview_specialEventId_idx" ON "EventReview"("specialEventId");

-- CreateIndex
CREATE INDEX "EventReview_venueId_idx" ON "EventReview"("venueId");

-- CreateIndex
CREATE INDEX "EventReview_createdAt_idx" ON "EventReview"("createdAt");
