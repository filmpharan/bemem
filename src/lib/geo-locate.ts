import * as d3 from "d3";
import type { FeatureCollection, Geometry } from "geojson";
import {
  normalizeThaiDistrictName,
  normalizeThaiProvinceName,
} from "@/lib/thai-provinces";

export interface NightlifeHotspot {
  id: string;
  label: string;
  fullLabel: string;
  coords: [number, number]; // [lng, lat]
  district: string;
  province: string;
}

/**
 * Curated popular Thai nightlife zones for 1-click scouting on desktop or mobile.
 */
export const NIGHTLIFE_HOTSPOTS: NightlifeHotspot[] = [
  {
    id: "thonglor",
    label: "ทองหล่อ",
    fullLabel: "ทองหล่อ / เอกมัย",
    coords: [100.5831, 13.7327],
    district: "วัฒนา",
    province: "กรุงเทพมหานคร",
  },
  {
    id: "khaosan",
    label: "ข้าวสาร",
    fullLabel: "ข้าวสาร",
    coords: [100.4974, 13.7588],
    district: "พระนคร",
    province: "กรุงเทพมหานคร",
  },
  {
    id: "nimman",
    label: "นิมมาน",
    fullLabel: "นิมมาน",
    coords: [98.9678, 18.7984],
    district: "เมืองเชียงใหม่",
    province: "เชียงใหม่",
  },
  {
    id: "pattaya",
    label: "พัทยา",
    fullLabel: "พัทยา",
    coords: [100.8825, 12.9236],
    district: "บางละมุง",
    province: "ชลบุรี",
  },
];

export const BKK_METRO_PROVINCES = new Set<string>([
  "กรุงเทพมหานคร",
  "นนทบุรี",
  "ปทุมธานี",
  "สมุทรปราการ",
  "นครปฐม",
  "สมุทรสาคร",
]);

interface ProvinceProps {
  pro_th?: string;
}

interface DistrictProps {
  amp_th?: string;
  pro_th?: string;
}

interface SubdistrictProps {
  tam_th?: string;
  amp_th?: string;
  pro_th?: string;
}

/**
 * Resolves the exact sub-district (แขวง/ตำบล) from [lng, lat] using the lazy-loaded
 * Bangkok-Metro subdistricts GeoJSON.
 */
export function resolveSubdistrictFromCoords(
  lng: number,
  lat: number,
  subdistrictsGeo: FeatureCollection<Geometry, SubdistrictProps> | null,
  province?: string | null,
  district?: string | null
): { subdistrict: string | null; district: string | null } {
  if (!subdistrictsGeo || Number.isNaN(lng) || Number.isNaN(lat)) {
    return { subdistrict: null, district: district ?? null };
  }

  const point: [number, number] = [lng, lat];
  let candidates = subdistrictsGeo.features;

  if (province) {
    const byProv = candidates.filter((f) => {
      const p =
        normalizeThaiProvinceName(f.properties?.pro_th ?? "") ||
        f.properties?.pro_th ||
        "";
      return p === province;
    });
    if (byProv.length > 0) candidates = byProv;
  }

  if (district) {
    const normDist = normalizeThaiDistrictName(district);
    const byDist = candidates.filter(
      (f) => normalizeThaiDistrictName(f.properties?.amp_th ?? "") === normDist
    );
    if (byDist.length > 0) candidates = byDist;
  }

  for (const feature of candidates) {
    if (d3.geoContains(feature, point)) {
      const tam = (feature.properties?.tam_th ?? "").trim() || null;
      const amp = (feature.properties?.amp_th ?? "").trim() || district || null;
      return { subdistrict: tam, district: amp };
    }
  }

  return { subdistrict: null, district: district ?? null };
}

/**
 * Zero-cost client-side reverse geocoding using D3 point-in-polygon (`d3.geoContains`)
 * against our locally bundled Thailand 77-province, 928-district, and optional BKK-Metro sub-district GeoJSON files.
 */
export function resolveThaiLocationFromCoords(
  lng: number,
  lat: number,
  provincesGeo: FeatureCollection<Geometry, ProvinceProps> | null,
  districtsGeo: FeatureCollection<Geometry, DistrictProps> | null,
  subdistrictsGeo?: FeatureCollection<Geometry, SubdistrictProps> | null
): {
  province: string | null;
  district: string | null;
  subdistrict: string | null;
} {
  if (!provincesGeo || Number.isNaN(lng) || Number.isNaN(lat)) {
    return { province: null, district: null, subdistrict: null };
  }

  const point: [number, number] = [lng, lat];
  let matchedProvince: string | null = null;

  for (const feature of provincesGeo.features) {
    if (d3.geoContains(feature, point)) {
      const raw = feature.properties?.pro_th ?? "";
      matchedProvince = normalizeThaiProvinceName(raw) || raw || null;
      break;
    }
  }

  let matchedDistrict: string | null = null;
  if (districtsGeo) {
    const candidates = matchedProvince
      ? districtsGeo.features.filter((f) => {
          const prov =
            normalizeThaiProvinceName(f.properties?.pro_th ?? "") ||
            f.properties?.pro_th ||
            "";
          return prov === matchedProvince;
        })
      : districtsGeo.features;

    for (const feature of candidates) {
      if (d3.geoContains(feature, point)) {
        const rawAmp = (feature.properties?.amp_th ?? "").trim();
        matchedDistrict = rawAmp || null;
        if (!matchedProvince && feature.properties?.pro_th) {
          matchedProvince =
            normalizeThaiProvinceName(feature.properties.pro_th) ||
            feature.properties.pro_th;
        }
        break;
      }
    }
  }

  let matchedSubdistrict: string | null = null;
  if (subdistrictsGeo && matchedProvince && BKK_METRO_PROVINCES.has(matchedProvince)) {
    const subRes = resolveSubdistrictFromCoords(
      lng,
      lat,
      subdistrictsGeo,
      matchedProvince,
      matchedDistrict
    );
    matchedSubdistrict = subRes.subdistrict;
  }

  return {
    province: matchedProvince,
    district: matchedDistrict,
    subdistrict: matchedSubdistrict,
  };
}

/**
 * Checks whether an event's venue district matches a target Thai district name.
 */
export function isSameThaiDistrict(
  venueDistrict: string,
  targetDistrict: string | null | undefined
): boolean {
  if (!venueDistrict || !targetDistrict) return false;
  const a = normalizeThaiDistrictName(venueDistrict);
  const b = normalizeThaiDistrictName(targetDistrict);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Returns `YYYY-MM-DD` for a given Date/ISO string in Thailand local timezone (Asia/Bangkok).
 */
export function getBangkokDateKey(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "";
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bkk.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isEventTonight(eventDate: Date | string): boolean {
  return getBangkokDateKey(eventDate) === getBangkokDateKey(new Date());
}

export function isEventTomorrow(eventDate: Date | string): boolean {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return getBangkokDateKey(eventDate) === getBangkokDateKey(tomorrow);
}

export function isEventWithinDays(
  eventDate: Date | string,
  days: number
): boolean {
  const target = typeof eventDate === "string" ? new Date(eventDate) : eventDate;
  if (Number.isNaN(target.getTime())) return false;

  const nowBkk = new Date(Date.now() + BANGKOK_OFFSET_MS);
  const startOfTodayUtc =
    Date.UTC(
      nowBkk.getUTCFullYear(),
      nowBkk.getUTCMonth(),
      nowBkk.getUTCDate(),
      0,
      0,
      0
    ) - BANGKOK_OFFSET_MS;
  const endUtc = startOfTodayUtc + days * 24 * 60 * 60 * 1000;
  const t = target.getTime();
  return t >= startOfTodayUtc && t < endUtc;
}
