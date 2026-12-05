import { prisma } from "@/lib/prisma";

export type EventTimeframe = "all" | "today" | "tomorrow" | "week" | "month";
export type EventScope = "upcoming" | "past" | "all";

export interface ConcertEventDTO {
  id: string;
  eventDate: string;
  timeText: string | null;
  posterUrl: string | null;
  notes: string | null;
  organizer?: string | null;
  artist: {
    id: string;
    name: string;
    imageUrl: string | null;
    coverImageUrl: string | null;
  };
  venue: {
    id: string;
    name: string;
    district: string;
    province: string;
  };
}

export interface FilteredEventsResponse {
  events: ConcertEventDTO[];
  provinceCounts: Record<string, number>;
  availableDistricts: string[];
}

export interface EventFilterParams {
  province?: string;
  district?: string;
  q?: string;
  timeframe?: EventTimeframe;
  scope?: EventScope;
}

export function getBangkokStartOfTodayDate(): Date {
  const now = new Date();
  const bangkokOffsetMs = 7 * 60 * 60 * 1000;
  const bangkokNow = new Date(now.getTime() + bangkokOffsetMs);
  const year = bangkokNow.getUTCFullYear();
  const month = bangkokNow.getUTCMonth();
  const day = bangkokNow.getUTCDate();
  return new Date(Date.UTC(year, month, day, 0, 0, 0) - bangkokOffsetMs);
}

function getBangkokDateRange(
  timeframe: EventTimeframe,
  scope: EventScope = "upcoming"
): {
  gte?: Date;
  lt?: Date;
} {
  const startOfToday = getBangkokStartOfTodayDate();
  const dayMs = 24 * 60 * 60 * 1000;

  if (scope === "past") {
    return { lt: startOfToday };
  }

  if (timeframe === "all") {
    return scope === "all" ? {} : { gte: startOfToday };
  }

  if (timeframe === "today") {
    return { gte: startOfToday, lt: new Date(startOfToday.getTime() + dayMs) };
  }

  if (timeframe === "tomorrow") {
    return {
      gte: new Date(startOfToday.getTime() + dayMs),
      lt: new Date(startOfToday.getTime() + 2 * dayMs),
    };
  }

  if (timeframe === "week") {
    return {
      gte: startOfToday,
      lt: new Date(startOfToday.getTime() + 7 * dayMs),
    };
  }

  return {
    gte: startOfToday,
    lt: new Date(startOfToday.getTime() + 31 * dayMs),
  };
}

export function parseTimeframe(value: string | null | undefined): EventTimeframe {
  if (
    value === "today" ||
    value === "tomorrow" ||
    value === "week" ||
    value === "month"
  ) {
    return value;
  }
  return "all";
}

export function parseEventScope(
  value: string | null | undefined,
  fallback: EventScope = "upcoming"
): EventScope {
  if (value === "upcoming" || value === "past" || value === "all") {
    return value;
  }
  return fallback;
}

export async function queryFilteredEvents(
  params: EventFilterParams = {}
): Promise<FilteredEventsResponse> {
  const province = params.province?.trim() || "";
  const district = params.district?.trim() || "";
  const query = params.q?.trim().toLowerCase() || "";
  const timeframe = params.timeframe ?? "all";
  const scope = params.scope ?? "upcoming";

  const dateRange = getBangkokDateRange(timeframe, scope);

  const [baseEvents, venueDistrictRows] = await Promise.all([
    prisma.event.findMany({
      where:
        dateRange.gte || dateRange.lt
          ? {
              eventDate: {
                ...(dateRange.gte ? { gte: dateRange.gte } : {}),
                ...(dateRange.lt ? { lt: dateRange.lt } : {}),
              },
            }
          : undefined,
      include: {
        artist: true,
        venue: true,
      },
      orderBy: {
        eventDate: scope === "past" ? "desc" : "asc",
      },
    }),
    prisma.venue.findMany({
      where: province ? { province } : undefined,
      select: { district: true },
      distinct: ["district"],
      orderBy: { district: "asc" },
    }),
  ]);

  const searchMatched = query
    ? baseEvents.filter((ev) => {
        return (
          ev.artist.name.toLowerCase().includes(query) ||
          ev.venue.name.toLowerCase().includes(query) ||
          ev.venue.district.toLowerCase().includes(query) ||
          ev.venue.province.toLowerCase().includes(query) ||
          (ev.organizer ?? "").toLowerCase().includes(query)
        );
      })
    : baseEvents;

  const provinceCounts: Record<string, number> = {};
  for (const ev of searchMatched) {
    provinceCounts[ev.venue.province] =
      (provinceCounts[ev.venue.province] ?? 0) + 1;
  }

  const finalEvents = searchMatched.filter((ev) => {
    if (province && ev.venue.province !== province) return false;
    if (district && ev.venue.district !== district) return false;
    return true;
  });

  const events: ConcertEventDTO[] = finalEvents.map((ev) => ({
    id: ev.id,
    eventDate: ev.eventDate.toISOString(),
    timeText: ev.timeText,
    posterUrl: ev.posterUrl,
    notes: ev.notes,
    organizer: ev.organizer,
    artist: {
      id: ev.artist.id,
      name: ev.artist.name,
      imageUrl: ev.artist.imageUrl,
      coverImageUrl: ev.artist.coverImageUrl,
    },
    venue: {
      id: ev.venue.id,
      name: ev.venue.name,
      district: ev.venue.district,
      province: ev.venue.province,
    },
  }));

  const availableDistricts = venueDistrictRows
    .map((v) => v.district)
    .sort((a, b) => a.localeCompare(b, "th"));

  return {
    events,
    provinceCounts,
    availableDistricts,
  };
}
