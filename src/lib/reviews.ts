export const ARTIST_VIBE_TAGS = [
  "โชว์เดือดมาก",
  "ร้องสดโหด",
  "เอนเตอร์เทนสนุก",
  "เล่นคุ้มเวลา",
] as const;

export const VENUE_VIBE_TAGS = [
  "ระบบเสียงดี",
  "มุมมองชัดไม่บัง",
  "จัดการคิวไว",
  "คนแน่นมาก",
  "เดินทาง/จอดรถสะดวก",
] as const;

export interface ReviewDTO {
  id: string;
  targetType: "EVENT" | "SPECIAL_EVENT";
  eventId: string | null;
  specialEventId: string | null;
  eventTitle: string;
  eventDate: string | null;
  taggedArtists: Array<{ id: string; name: string }>;
  venueName: string;
  venueId: string | null;
  organizerTag: string | null;
  rating: number;
  artistVibeTags: string[];
  venueVibeTags: string[];
  comment: string;
  createdAt: string;
  author: {
    username: string;
    displayName: string;
    avatarColor: string;
  };
}

export interface PastEventOptionDTO {
  targetType: "EVENT" | "SPECIAL_EVENT";
  id: string;
  title: string;
  dateIso: string;
  venueName: string;
  venueId: string | null;
  province: string;
  organizer: string | null;
  artistId: string | null;
  artistName: string | null;
  lineupArtists: Array<{ id: string; name: string }>;
}

export interface ReviewsApiResponse {
  reviews: ReviewDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
  vibeCounts: {
    artist: Record<string, number>;
    venue: Record<string, number>;
  };
  facets: {
    artists: Array<{ id: string; name: string; count: number }>;
    venues: Array<{ name: string; venueId: string | null; count: number }>;
    organizers: Array<{ name: string; count: number }>;
  };
}

export function safeParseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
  } catch {
    return [];
  }
}
