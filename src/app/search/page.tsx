import { Suspense } from "react";
import { connection } from "next/server";
import {
  ArtistDirectory,
  type ArtistDirectoryItem,
} from "@/components/search/ArtistDirectory";
import { ClayCard } from "@/components/ui/ClayCard";
import { prisma } from "@/lib/prisma";

async function ArtistDirectoryLoader() {
  await connection();

  const artists = await prisma.artist.findMany({
    include: {
      events: {
        include: {
          venue: true,
        },
        orderBy: {
          eventDate: "asc",
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });

  const serialized: ArtistDirectoryItem[] = artists.map((artist) => ({
    id: artist.id,
    name: artist.name,
    imageUrl: artist.imageUrl,
    events: artist.events.map((ev) => ({
      id: ev.id,
      eventDate: ev.eventDate.toISOString(),
      timeText: ev.timeText,
      posterUrl: ev.posterUrl,
      notes: ev.notes,
      venueName: ev.venue.name,
      district: ev.venue.district,
      province: ev.venue.province,
    })),
  }));

  return <ArtistDirectory artists={serialized} />;
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <ClayCard padding="lg" className="text-center text-sm text-[#647087]">
          กำลังโหลดรายชื่อศิลปินจาก SQLite...
        </ClayCard>
      }
    >
      <ArtistDirectoryLoader />
    </Suspense>
  );
}
