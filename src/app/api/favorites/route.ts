import { NextResponse, connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { ConcertEventDTO } from "@/lib/events-query";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection();

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({
        favoriteEventIds: [],
        favorites: [],
      });
    }

    const rows = await prisma.favorite.findMany({
      where: { userId: user.id },
      include: {
        event: {
          include: {
            artist: true,
            venue: true,
          },
        },
      },
      orderBy: {
        event: {
          eventDate: "asc",
        },
      },
    });

    const favorites: ConcertEventDTO[] = rows.map((row) => ({
      id: row.event.id,
      eventDate: row.event.eventDate.toISOString(),
      timeText: row.event.timeText,
      posterUrl: row.event.posterUrl,
      notes: row.event.notes,
      artist: {
        id: row.event.artist.id,
        name: row.event.artist.name,
        imageUrl: row.event.artist.imageUrl,
        coverImageUrl: row.event.artist.coverImageUrl,
      },
      venue: {
        id: row.event.venue.id,
        name: row.event.venue.name,
        district: row.event.venue.district,
        province: row.event.venue.province,
      },
    }));

    return NextResponse.json({
      favoriteEventIds: favorites.map((ev) => ev.id),
      favorites,
    });
  } catch (error) {
    console.error("GET /api/favorites failed:", error);
    return NextResponse.json({
      favoriteEventIds: [],
      favorites: [],
    });
  }
}
