import type { ConcertEventDTO } from "@/lib/events-query";
import {
  computeFanRank,
  parseAvatarConfig,
  parseCardTheme,
  parseStringArray,
  type AvatarConfig,
  type CardTheme,
  type FanRank,
} from "@/lib/fan-pass";
import { prisma } from "@/lib/prisma";

export interface PublicUserProfileData {
  profile: {
    username: string;
    displayName: string;
    bio: string;
    avatarColor: string;
    clubName: string;
    favoriteArtists: string[];
    concertVibes: string[];
    anthemSong: string;
    cardTheme: CardTheme;
    avatarConfig: AvatarConfig;
    createdAt: string;
  };
  favorites: ConcertEventDTO[];
  stats: {
    totalFavorites: number;
    upcomingCount: number;
    uniqueProvinces: number;
    topArtist: string | null;
    fanRank: FanRank;
  };
  availableArtists: string[];
}

function getBangkokStartOfToday(): Date {
  const now = new Date();
  const bangkokOffsetMs = 7 * 60 * 60 * 1000;
  const bangkokNow = new Date(now.getTime() + bangkokOffsetMs);
  return new Date(
    Date.UTC(
      bangkokNow.getUTCFullYear(),
      bangkokNow.getUTCMonth(),
      bangkokNow.getUTCDate(),
      0,
      0,
      0
    ) - bangkokOffsetMs
  );
}

export function computeFanStats(favorites: ConcertEventDTO[]): {
  totalFavorites: number;
  upcomingCount: number;
  uniqueProvinces: number;
  topArtist: string | null;
  fanRank: FanRank;
} {
  const startOfTodayMs = getBangkokStartOfToday().getTime();
  let upcomingCount = 0;
  const provinceSet = new Set<string>();
  const artistCounts = new Map<string, number>();

  for (const ev of favorites) {
    if (new Date(ev.eventDate).getTime() >= startOfTodayMs) {
      upcomingCount += 1;
    }
    if (ev.venue.province) {
      provinceSet.add(ev.venue.province);
    }
    const artistName = ev.artist.name;
    artistCounts.set(artistName, (artistCounts.get(artistName) ?? 0) + 1);
  }

  let topArtist: string | null = null;
  let maxCount = 0;
  artistCounts.forEach((count, name) => {
    if (count > maxCount) {
      maxCount = count;
      topArtist = name;
    }
  });

  return {
    totalFavorites: favorites.length,
    upcomingCount,
    uniqueProvinces: provinceSet.size,
    topArtist,
    fanRank: computeFanRank(favorites.length),
  };
}

export async function getPublicUserProfile(
  rawUsername: string
): Promise<PublicUserProfileData | null> {
  const username = rawUsername.trim().toLowerCase();
  if (!username) return null;

  const [user, allArtists] = await Promise.all([
    prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarColor: true,
        clubName: true,
        favoriteArtists: true,
        concertVibes: true,
        anthemSong: true,
        cardTheme: true,
        avatarConfig: true,
        createdAt: true,
        favorites: {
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
        },
      },
    }),
    prisma.artist.findMany({
      select: { name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!user) return null;

  const favorites: ConcertEventDTO[] = user.favorites.map((fav) => ({
    id: fav.event.id,
    eventDate: fav.event.eventDate.toISOString(),
    timeText: fav.event.timeText,
    posterUrl: fav.event.posterUrl,
    notes: fav.event.notes,
    artist: {
      id: fav.event.artist.id,
      name: fav.event.artist.name,
      imageUrl: fav.event.artist.imageUrl,
      coverImageUrl: fav.event.artist.coverImageUrl,
    },
    venue: {
      id: fav.event.venue.id,
      name: fav.event.venue.name,
      district: fav.event.venue.district,
      province: fav.event.venue.province,
    },
  }));

  return {
    profile: {
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      avatarColor: user.avatarColor,
      clubName: user.clubName ?? "",
      favoriteArtists: parseStringArray(user.favoriteArtists).slice(0, 3),
      concertVibes: parseStringArray(user.concertVibes).slice(0, 4),
      anthemSong: user.anthemSong ?? "",
      cardTheme: parseCardTheme(user.cardTheme),
      avatarConfig: parseAvatarConfig(user.avatarConfig, user.avatarColor),
      createdAt: user.createdAt.toISOString(),
    },
    favorites,
    stats: computeFanStats(favorites),
    availableArtists: allArtists.map((a) => a.name),
  };
}
