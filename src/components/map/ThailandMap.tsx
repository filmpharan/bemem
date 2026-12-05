"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clock,
  Image as ImageIcon,
  Loader2,
  LocateFixed,
  Minus,
  Music2,
  Navigation,
  Plus,
  RotateCcw,
  Route,
  X,
} from "lucide-react";
import { ClayButton } from "@/components/ui/ClayButton";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { PosterLightbox } from "@/components/ui/PosterLightbox";
import type { ConcertEventDTO } from "@/lib/events-query";
import type { SpecialEventDTO } from "@/lib/special-events-query";
import {
  BKK_METRO_PROVINCES,
  isSameThaiDistrict,
  resolveSubdistrictFromCoords,
  resolveThaiLocationFromCoords,
} from "@/lib/geo-locate";
import { buildGoogleMapsUrl } from "@/lib/maps-url";
import {
  getProvinceByThaiName,
  normalizeThaiDistrictName,
  normalizeThaiProvinceName,
} from "@/lib/thai-provinces";
import { cn } from "@/lib/utils";

const SVG_WIDTH = 600;
const SVG_HEIGHT = 820;
const FIT_PADDING = 26;

// Semantic Zoom v2 + Level-3 Sub-District hysteresis thresholds
const ZOOM_EXIT_THRESHOLD = 2.2;
const ZOOM_ENTER_THRESHOLD = 2.8;
const CROSSHAIR_THRESHOLD = 2.4;
const ZOOM_SUBDISTRICT_ENTER = 10;
const ZOOM_SUBDISTRICT_EXIT = 9;

const thaiDateFormatter = new Intl.DateTimeFormat("th-TH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

interface ProvinceProperties {
  pro_code?: string;
  pro_th?: string;
  pro_en?: string;
}

interface DistrictProperties {
  amp_code?: string;
  amp_th?: string;
  amp_en?: string;
  pro_code?: string;
  pro_th?: string;
}

interface SubdistrictProperties {
  tam_code?: string;
  tam_th?: string;
  amp_code?: string;
  amp_th?: string;
  pro_code?: string;
  pro_th?: string;
}

type ProvinceFeature = Feature<Geometry, ProvinceProperties>;
type DistrictFeature = Feature<Geometry, DistrictProperties>;
type SubdistrictFeature = Feature<Geometry, SubdistrictProperties>;
type ProvinceFC = FeatureCollection<Geometry, ProvinceProperties>;
type DistrictFC = FeatureCollection<Geometry, DistrictProperties>;
type SubdistrictFC = FeatureCollection<Geometry, SubdistrictProperties>;

// Module-level caches so each GeoJSON file is fetched at most once per browser session
let cachedProvincesGeo: ProvinceFC | null = null;
const cachedDistrictsByProCode = new Map<string, DistrictFC>();
let cachedBkkSubdistricts: SubdistrictFC | null = null;

interface TooltipState {
  title: string;
  subtitle: string;
  count: number;
  x: number;
  y: number;
  containerWidth: number;
}

export interface ActiveUserLocation {
  lng: number;
  lat: number;
  province: string | null;
  district: string | null;
  label?: string;
}

export interface ThailandMapProps {
  provinceCounts: Record<string, number>;
  selectedProvince: string;
  onSelectProvince: (provinceName: string) => void;
  events: ConcertEventDTO[];
  catalogEvents: ConcertEventDTO[];
  specialEvents?: SpecialEventDTO[];
  onOpenSpecialEvent?: (event: SpecialEventDTO) => void;
  availableArtists: string[];
  selectedTourArtist: string;
  onSelectTourArtist: (artistName: string) => void;
  selectedVenueName?: string;
  onSelectVenue?: (venueName: string) => void;
  userLocation?: ActiveUserLocation | null;
  isLocating?: boolean;
  locationError?: string | null;
  onRequestGps?: () => void;
  onClearLocation?: () => void;
  onLocationResolved?: (resolved: {
    province: string | null;
    district: string | null;
  }) => void;
  className?: string;
}

function buildCurvedRoutePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curveDirection = 1
): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const bend = Math.min(Math.max(dist * 0.22, 20), 68) * curveDirection;
  const nx = -dy / dist;
  const ny = dx / dist;
  const cx = mx + nx * bend;
  const cy = my + ny * bend;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function radialOffset(
  index: number,
  total: number,
  zoomK: number
): { dx: number; dy: number } {
  if (total <= 1) return { dx: 0, dy: 0 };
  const radius = 16 / Math.max(zoomK, 1);
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  return {
    dx: Math.cos(angle) * radius,
    dy: Math.sin(angle) * radius,
  };
}

export function ThailandMap({
  provinceCounts,
  selectedProvince,
  onSelectProvince,
  events,
  catalogEvents,
  specialEvents = [],
  onOpenSpecialEvent,
  availableArtists,
  selectedTourArtist,
  onSelectTourArtist,
  selectedVenueName = "",
  onSelectVenue,
  userLocation = null,
  isLocating = false,
  locationError = null,
  onRequestGps,
  onClearLocation,
  onLocationResolved,
  className,
}: ThailandMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<
    SVGSVGElement,
    unknown
  > | null>(null);

  // Sync guards for programmatic transitions vs user pan/zoom
  const isProgrammaticZoomRef = useRef(false);
  const skipNextFlyToRef = useRef(false);

  const [provincesGeo, setProvincesGeo] = useState<ProvinceFC | null>(
    cachedProvincesGeo
  );
  const [districtsVersion, setDistrictsVersion] = useState(0);
  const [isLoadingDistricts, setIsLoadingDistricts] = useState(false);
  const [bkkSubdistrictsGeo, setBkkSubdistrictsGeo] =
    useState<SubdistrictFC | null>(cachedBkkSubdistricts);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [transform, setTransform] = useState<d3.ZoomTransform>(d3.zoomIdentity);
  const [isSubdistrictMode, setIsSubdistrictMode] = useState(false);
  const [centerSubdistrict, setCenterSubdistrict] = useState<{
    tamTh: string;
    ampTh: string;
  } | null>(null);
  const [hoveredProvince, setHoveredProvince] = useState<string | null>(null);
  const [hoveredDistrictCode, setHoveredDistrictCode] = useState<string | null>(
    null
  );
  const [hoveredSubdistrictCode, setHoveredSubdistrictCode] = useState<
    string | null
  >(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [activeVenueEventId, setActiveVenueEventId] = useState<string | null>(
    null
  );
  const [showTourPopover, setShowTourPopover] = useState(false);
  const [lightboxPoster, setLightboxPoster] = useState<{
    url: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const [viewportSize, setViewportSize] = useState<{
    width: number;
    height: number;
  }>({ width: SVG_WIDTH, height: SVG_HEIGHT });

  // Track responsive container size cleanly via ResizeObserver (for Mobile & Desktop Split-Screen)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setViewportSize((prev) =>
          Math.abs(prev.width - width) < 2 && Math.abs(prev.height - height) < 2
            ? prev
            : { width, height }
        );
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Step 1: Fetch ONLY lightweight thailand-provinces.geojson on mount with 12s timeout & retry support
  useEffect(() => {
    if (cachedProvincesGeo) {
      setProvincesGeo(cachedProvincesGeo);
      setGeoError(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    async function loadProvinces() {
      setGeoError(null);
      try {
        const res = await fetch("/geo/thailand-provinces.geojson", {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`โหลดแผนที่ไม่สำเร็จ (HTTP ${res.status})`);
        }
        const provinces = (await res.json()) as ProvinceFC;
        if (!provinces?.features?.length) {
          throw new Error("ข้อมูลแผนที่ไม่สมบูรณ์ กรุณาลองโหลดใหม่");
        }
        cachedProvincesGeo = provinces;
        if (!cancelled) {
          setProvincesGeo(provinces);
        }
      } catch (err) {
        if (cancelled) return;
        const isAbort =
          err instanceof Error && err.name === "AbortError";
        setGeoError(
          isAbort
            ? "การโหลดแผนที่ใช้เวลานานเกินไป (Timeout) กรุณาตรวจสอบ Wi-Fi แล้วกดลองโหลดใหม่"
            : err instanceof Error
              ? err.message
              : "เกิดข้อผิดพลาดในการโหลดข้อมูลแผนที่"
        );
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    void loadProvinces();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [reloadNonce]);

  // Helper to fetch a single province's lightweight districts file (~5–45 KB) on demand
  const ensureDistrictsForProCode = useCallback(
    async (proCode: string): Promise<DistrictFC | null> => {
      if (!proCode) return null;
      const cached = cachedDistrictsByProCode.get(proCode);
      if (cached) return cached;

      setIsLoadingDistricts(true);
      try {
        const res = await fetch(`/geo/districts/${proCode}.json`);
        if (!res.ok) return null;
        const fc = (await res.json()) as DistrictFC;
        cachedDistrictsByProCode.set(proCode, fc);
        setDistrictsVersion((v) => v + 1);
        return fc;
      } catch {
        return null;
      } finally {
        setIsLoadingDistricts(false);
      }
    },
    []
  );

  // Lazy-load Bangkok-Metro sub-district GeoJSON ONLY when zooming deep (k >= 9) into one of the 6 BKK-Metro provinces
  useEffect(() => {
    const targetProv = selectedProvince || userLocation?.province || "";
    if (!targetProv || !BKK_METRO_PROVINCES.has(targetProv)) return;
    if (transform.k < ZOOM_SUBDISTRICT_EXIT && !isSubdistrictMode) return;

    if (cachedBkkSubdistricts) {
      setBkkSubdistrictsGeo(cachedBkkSubdistricts);
      return;
    }

    let cancelled = false;
    fetch("/geo/bkk-metro-subdistricts.geojson")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: SubdistrictFC | null) => {
        if (json && !cancelled) {
          cachedBkkSubdistricts = json;
          setBkkSubdistrictsGeo(json);
        }
      })
      .catch(() => {
        // Non-fatal: map continues working at district level
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedProvince,
    userLocation?.province,
    transform.k,
    isSubdistrictMode,
  ]);

  // Build D3 GeoMercator projection fitted cleanly inside the SVG viewport
  const { projection, pathGenerator, provinceEntries } = useMemo(() => {
    if (!provincesGeo) {
      return {
        projection: null,
        pathGenerator: null,
        provinceEntries: [] as Array<{
          id: string;
          provinceTh: string;
          feature: ProvinceFeature;
          d: string;
          centroid: [number, number];
          bounds: [[number, number], [number, number]];
        }>,
      };
    }

    const proj = d3
      .geoMercator()
      .fitExtent(
        [
          [FIT_PADDING, FIT_PADDING],
          [SVG_WIDTH - FIT_PADDING, SVG_HEIGHT - FIT_PADDING],
        ],
        provincesGeo
      );

    const pathGen = d3.geoPath(proj);

    const provEntries = provincesGeo.features
      .map((feature, idx) => {
        const rawName = feature.properties?.pro_th ?? "";
        const provinceTh = normalizeThaiProvinceName(rawName) || rawName;
        const d = pathGen(feature) ?? "";
        const centroid = pathGen.centroid(feature) as [number, number];
        const bounds = pathGen.bounds(feature);
        return {
          id: feature.properties?.pro_code ?? `prov-${idx}`,
          provinceTh,
          feature,
          d,
          centroid,
          bounds,
        };
      })
      .filter((e) => Boolean(e.d) && !Number.isNaN(e.centroid[0]));

    return {
      projection: proj,
      pathGenerator: pathGen,
      provinceEntries: provEntries,
    };
  }, [provincesGeo]);

  const provinceMap = useMemo(() => {
    return new Map(provinceEntries.map((p) => [p.provinceTh, p]));
  }, [provinceEntries]);

  // Step 2: On-demand fetch of ONLY the active province's districts (~18 KB)
  useEffect(() => {
    if (!selectedProvince) return;
    const entry = provinceMap.get(selectedProvince);
    if (!entry) return;
    if (cachedDistrictsByProCode.has(entry.id)) return;
    void ensureDistrictsForProCode(entry.id);
  }, [selectedProvince, provinceMap, ensureDistrictsForProCode]);

  // Project districts ONLY for the currently selected province once loaded
  const activeDistricts = useMemo(() => {
    if (!selectedProvince || !pathGenerator) return [];
    const entry = provinceMap.get(selectedProvince);
    if (!entry) return [];
    // Reference districtsVersion so useMemo recalculates when async load completes
    void districtsVersion;
    const fc = cachedDistrictsByProCode.get(entry.id);
    if (!fc) return [];

    return fc.features
      .map((feature, idx) => {
        const ampTh = (feature.properties?.amp_th ?? "").trim();
        const d = pathGenerator(feature) ?? "";
        const centroid = pathGenerator.centroid(feature) as [number, number];
        const bounds = pathGenerator.bounds(feature);
        return {
          code: feature.properties?.amp_code ?? `amp-${idx}`,
          ampTh,
          normalizedAmp: normalizeThaiDistrictName(ampTh),
          d,
          centroid,
          bounds,
          feature,
        };
      })
      .filter((item) => Boolean(item.d) && !Number.isNaN(item.centroid[0]));
  }, [selectedProvince, provinceMap, pathGenerator, districtsVersion]);

  // Precompute projected Bangkok-Metro sub-district polygons once lazy-loaded
  const subdistrictsByProvince = useMemo(() => {
    const map = new Map<
      string,
      Array<{
        code: string;
        tamTh: string;
        ampTh: string;
        normalizedAmp: string;
        d: string;
        centroid: [number, number];
        feature: SubdistrictFeature;
      }>
    >();

    if (!bkkSubdistrictsGeo || !pathGenerator) return map;

    bkkSubdistrictsGeo.features.forEach((feature, idx) => {
      const rawProv = feature.properties?.pro_th ?? "";
      const provinceTh = normalizeThaiProvinceName(rawProv) || rawProv;
      const tamTh = (feature.properties?.tam_th ?? "").trim();
      const ampTh = (feature.properties?.amp_th ?? "").trim();
      const d = pathGenerator(feature) ?? "";
      const centroid = pathGenerator.centroid(feature) as [number, number];
      if (!provinceTh || !tamTh || !d || Number.isNaN(centroid[0])) return;

      const list = map.get(provinceTh) ?? [];
      list.push({
        code: feature.properties?.tam_code ?? `tam-${idx}`,
        tamTh,
        ampTh,
        normalizedAmp: normalizeThaiDistrictName(ampTh),
        d,
        centroid,
        feature,
      });
      map.set(provinceTh, list);
    });

    return map;
  }, [bkkSubdistrictsGeo, pathGenerator]);

  // Keep refs fresh for D3 zoom handler so zoom doesn't re-bind on state updates
  const selectedProvinceRef = useRef(selectedProvince);
  selectedProvinceRef.current = selectedProvince;

  const isSubdistrictModeRef = useRef(isSubdistrictMode);
  isSubdistrictModeRef.current = isSubdistrictMode;

  const subdistrictsByProvinceRef = useRef(subdistrictsByProvince);
  subdistrictsByProvinceRef.current = subdistrictsByProvince;

  const onSelectProvinceRef = useRef(onSelectProvince);
  onSelectProvinceRef.current = onSelectProvince;

  const onSelectVenueRef = useRef(onSelectVenue);
  onSelectVenueRef.current = onSelectVenue;

  const projectionRef = useRef(projection);
  projectionRef.current = projection;

  const provinceEntriesRef = useRef(provinceEntries);
  provinceEntriesRef.current = provinceEntries;

  // Attach D3.js v7 Free Pan/Zoom + Semantic Zoom v2 listener
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !provincesGeo) return;

    const svg = d3.select(svgEl);

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 50])
      .translateExtent([
        [-180, -180],
        [SVG_WIDTH + 180, SVG_HEIGHT + 180],
      ])
      .on("zoom", (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        const t = event.transform;
        setTransform(t);

        const k = t.k;
        const activeProvForSub = selectedProvinceRef.current;

        // Level-3 Semantic Zoom hysteresis (Sub-Districts in 6 BKK-Metro provinces)
        const isMetro =
          Boolean(activeProvForSub) && BKK_METRO_PROVINCES.has(activeProvForSub);
        let nextSubMode = isSubdistrictModeRef.current;
        if (isMetro && k >= ZOOM_SUBDISTRICT_ENTER) {
          nextSubMode = true;
        } else if (!isMetro || k < ZOOM_SUBDISTRICT_EXIT) {
          nextSubMode = false;
        }
        if (nextSubMode !== isSubdistrictModeRef.current) {
          isSubdistrictModeRef.current = nextSubMode;
          setIsSubdistrictMode(nextSubMode);
          if (!nextSubMode) setCenterSubdistrict(null);
        }

        // Update center sub-district label when in Level-3 Sub-District Mode
        if (nextSubMode && projectionRef.current) {
          const [px, py] = t.invert([SVG_WIDTH / 2, SVG_HEIGHT / 2]);
          const lonLat = projectionRef.current.invert?.([px, py]);
          if (lonLat && !Number.isNaN(lonLat[0]) && !Number.isNaN(lonLat[1])) {
            const subList =
              subdistrictsByProvinceRef.current.get(activeProvForSub) ?? [];
            const subHit = subList.find((s) =>
              d3.geoContains(s.feature, lonLat)
            );
            if (subHit) {
              setCenterSubdistrict((prev) =>
                prev?.tamTh === subHit.tamTh && prev?.ampTh === subHit.ampTh
                  ? prev
                  : { tamTh: subHit.tamTh, ampTh: subHit.ampTh }
              );
            }
          }
        }

        // Do NOT run Country/Province auto-switch while programmatic fly-to is running
        if (isProgrammaticZoomRef.current) return;

        const currentProv = selectedProvinceRef.current;

        // 1. Auto-Exit to Country Mode when user zooms out below 2.2x
        if (currentProv && k < ZOOM_EXIT_THRESHOLD) {
          skipNextFlyToRef.current = true;
          onSelectProvinceRef.current("");
          onSelectVenueRef.current?.("");
          setActiveVenueEventId(null);
          return;
        }

        // 2. Auto-Enter / Seamless Neighbor Panning when zoomed in >= 2.8x
        if (k >= ZOOM_ENTER_THRESHOLD && projectionRef.current) {
          const [px, py] = t.invert([SVG_WIDTH / 2, SVG_HEIGHT / 2]);
          const lonLat = projectionRef.current.invert?.([px, py]);
          if (lonLat && !Number.isNaN(lonLat[0]) && !Number.isNaN(lonLat[1])) {
            const hit = provinceEntriesRef.current.find((entry) =>
              d3.geoContains(entry.feature, lonLat)
            );
            if (hit && hit.provinceTh !== currentProv) {
              skipNextFlyToRef.current = true;
              onSelectProvinceRef.current(hit.provinceTh);
              onSelectVenueRef.current?.("");
              setActiveVenueEventId(null);
            }
          }
        }
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    // Prevent double-click default jump from conflicting with province click
    svg.on("dblclick.zoom", null);

    return () => {
      svg.on(".zoom", null);
    };
  }, [provincesGeo]);

  // Programmatic smooth camera fly-to a specific district bounding box (clamped [4, 32])
  const flyToDistrictBounds = useCallback(
    (bounds: [[number, number], [number, number]]) => {
      const svgEl = svgRef.current;
      const zoom = zoomBehaviorRef.current;
      if (!svgEl || !zoom) return;

      const [[x0, y0], [x1, y1]] = bounds;
      const dx = Math.max(x1 - x0, 4);
      const dy = Math.max(y1 - y0, 4);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;

      const scale = Math.min(
        32,
        Math.max(4, 0.62 / Math.max(dx / SVG_WIDTH, dy / SVG_HEIGHT))
      );
      const tx = SVG_WIDTH / 2 - scale * cx;
      const ty = SVG_HEIGHT / 2 - scale * cy;

      const target = d3.zoomIdentity.translate(tx, ty).scale(scale);

      isProgrammaticZoomRef.current = true;
      d3.select(svgEl)
        .transition()
        .duration(650)
        .ease(d3.easeCubicInOut)
        .call(zoom.transform, target)
        .on("end interrupt", () => {
          isProgrammaticZoomRef.current = false;
        });
    },
    []
  );

  // Programmatic smooth camera fly-to a specific province
  const flyToProvince = useCallback(
    (provinceName: string) => {
      const svgEl = svgRef.current;
      const zoom = zoomBehaviorRef.current;
      const entry = provinceMap.get(provinceName);
      if (!svgEl || !zoom || !entry) return;

      const [[x0, y0], [x1, y1]] = entry.bounds;
      const dx = Math.max(x1 - x0, 10);
      const dy = Math.max(y1 - y0, 10);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;

      const scale = Math.min(
        18,
        Math.max(3.2, 0.72 / Math.max(dx / SVG_WIDTH, dy / SVG_HEIGHT))
      );
      const tx = SVG_WIDTH / 2 - scale * cx;
      const ty = SVG_HEIGHT / 2 - scale * cy;

      const target = d3.zoomIdentity.translate(tx, ty).scale(scale);

      isProgrammaticZoomRef.current = true;
      d3.select(svgEl)
        .transition()
        .duration(650)
        .ease(d3.easeCubicInOut)
        .call(zoom.transform, target)
        .on("end interrupt", () => {
          isProgrammaticZoomRef.current = false;
        });
    },
    [provinceMap]
  );

  // Programmatic smooth camera reset to Full Thailand
  const flyToCountry = useCallback(() => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    isProgrammaticZoomRef.current = true;
    d3.select(svgEl)
      .transition()
      .duration(650)
      .ease(d3.easeCubicInOut)
      .call(zoom.transform, d3.zoomIdentity)
      .on("end interrupt", () => {
        isProgrammaticZoomRef.current = false;
      });
  }, []);

  // Sync camera when selectedProvince or active userLocation district changes
  useEffect(() => {
    if (!provincesGeo) return;

    if (skipNextFlyToRef.current) {
      skipNextFlyToRef.current = false;
      return;
    }

    setActiveVenueEventId(null);

    if (selectedProvince) {
      // If Near Me / Hotspot has a matching district inside this province, fly straight to the district!
      if (
        userLocation?.province === selectedProvince &&
        userLocation.district
      ) {
        const matchedDist = activeDistricts.find((d) =>
          isSameThaiDistrict(d.ampTh, userLocation.district)
        );
        if (matchedDist) {
          flyToDistrictBounds(matchedDist.bounds);
          return;
        }
      }
      flyToProvince(selectedProvince);
    } else {
      setIsSubdistrictMode(false);
      setCenterSubdistrict(null);
      flyToCountry();
    }
  }, [
    selectedProvince,
    userLocation?.province,
    userLocation?.district,
    userLocation?.lng,
    userLocation?.lat,
    provincesGeo,
    activeDistricts,
    flyToDistrictBounds,
    flyToProvince,
    flyToCountry,
  ]);

  // HUD zoom buttons (+ / -)
  const handleZoomBy = (factor: number) => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    d3.select(svgEl)
      .transition()
      .duration(320)
      .ease(d3.easeCubicOut)
      .call(zoom.scaleBy, factor);
  };

  const handleBackToCountry = () => {
    setActiveVenueEventId(null);
    onSelectVenue?.("");
    if (selectedProvince) {
      onSelectProvince("");
    } else {
      flyToCountry();
    }
  };

  const handleProvinceClick = (provinceNameTh: string) => {
    setTooltip(null);
    if (selectedProvince === provinceNameTh) {
      onSelectProvince("");
      onSelectVenue?.("");
    } else {
      onSelectProvince(provinceNameTh);
      onSelectVenue?.("");
    }
  };

  // Active provinces list for country pins & quick-select pills
  const activeProvinces = useMemo(() => {
    return Object.entries(provinceCounts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th"));
  }, [provinceCounts]);

  const totalMatchingEvents = useMemo(() => {
    return Object.values(provinceCounts).reduce((sum, count) => sum + count, 0);
  }, [provinceCounts]);

  // Active province's Bangkok-Metro Sub-District Polygons (Level-3 Semantic Zoom)
  const activeSubdistricts = useMemo(() => {
    if (!selectedProvince || !isSubdistrictMode) return [];
    return subdistrictsByProvince.get(selectedProvince) ?? [];
  }, [selectedProvince, isSubdistrictMode, subdistrictsByProvince]);

  // Resolve exact แขวง/ตำบล for user's GPS / Hotspot location once BKK-Metro subdistricts load
  const userSubdistrictName = useMemo(() => {
    if (
      !userLocation ||
      !bkkSubdistrictsGeo ||
      !userLocation.province ||
      !BKK_METRO_PROVINCES.has(userLocation.province)
    ) {
      return null;
    }
    return resolveSubdistrictFromCoords(
      userLocation.lng,
      userLocation.lat,
      bkkSubdistrictsGeo,
      userLocation.province,
      userLocation.district
    ).subdistrict;
  }, [userLocation, bkkSubdistrictsGeo]);

  // Resolve real GPS coordinates: match province from provincesGeo first, then lazy-load ONLY that province's districts
  useEffect(() => {
    if (!provincesGeo || !userLocation) return;
    if (userLocation.province) return;

    let cancelled = false;
    async function resolveGpsOnDemand() {
      const provOnly = resolveThaiLocationFromCoords(
        userLocation!.lng,
        userLocation!.lat,
        provincesGeo,
        null
      );

      if (!provOnly.province) {
        if (!cancelled) onLocationResolved?.({ province: null, district: null });
        return;
      }

      const provEntry = provinceMap.get(provOnly.province);
      const distFc = provEntry
        ? await ensureDistrictsForProCode(provEntry.id)
        : null;

      if (cancelled) return;

      const full = resolveThaiLocationFromCoords(
        userLocation!.lng,
        userLocation!.lat,
        provincesGeo,
        distFc
      );
      onLocationResolved?.({
        province: full.province,
        district: full.district,
      });
    }

    void resolveGpsOnDemand();
    return () => {
      cancelled = true;
    };
  }, [
    provincesGeo,
    userLocation,
    provinceMap,
    ensureDistrictsForProCode,
    onLocationResolved,
  ]);

  // Concerts inside the currently focused single province (respects active filters/timeframe)
  const zoomedProvinceEvents = useMemo(() => {
    if (!selectedProvince) return [];
    return events.filter((ev) => ev.venue.province === selectedProvince);
  }, [selectedProvince, events]);

  // Projected [x, y] pixel position of user's GPS / Hotspot radar pin
  const userProjectedPoint = useMemo(() => {
    if (!userLocation || !projection) return null;
    const pt = projection([userLocation.lng, userLocation.lat]);
    if (!pt || Number.isNaN(pt[0]) || Number.isNaN(pt[1])) return null;
    return pt as [number, number];
  }, [userLocation, projection]);

  // Projected [x, y] pins for Multi-Day Special Events (exact lat/lng or province centroid fallback)
  const specialEventPins = useMemo(() => {
    if (!projection || specialEvents.length === 0) return [];
    const centroidByProvince = new Map(
      provinceEntries.map((p) => [p.provinceTh, p.centroid])
    );
    const pins: Array<{ event: SpecialEventDTO; x: number; y: number }> = [];
    for (const ev of specialEvents) {
      if (selectedProvince && ev.province !== selectedProvince) continue;
      let pt: [number, number] | null = null;
      if (ev.lat !== null && ev.lng !== null) {
        const projected = projection([ev.lng, ev.lat]);
        if (projected && !Number.isNaN(projected[0]) && !Number.isNaN(projected[1])) {
          pt = [projected[0], projected[1]];
        }
      }
      if (!pt) {
        const fallback = centroidByProvince.get(ev.province);
        if (fallback) pt = [fallback[0], fallback[1]];
      }
      if (pt) {
        pins.push({ event: ev, x: pt[0], y: pt[1] });
      }
    }
    return pins;
  }, [projection, specialEvents, provinceEntries, selectedProvince]);

  // Map concerts in the active province to their exact district centroid (with non-overlapping offset)
  const { venuePins, districtConcertCount } = useMemo(() => {
    if (!selectedProvince || zoomedProvinceEvents.length === 0) {
      return {
        venuePins: [] as Array<{
          event: ConcertEventDTO;
          x: number;
          y: number;
          matchedDistrict: string | null;
        }>,
        districtConcertCount: new Map<string, number>(),
      };
    }

    const provEntry = provinceMap.get(selectedProvince);
    const fallbackCentroid: [number, number] = provEntry?.centroid ?? [
      SVG_WIDTH / 2,
      SVG_HEIGHT / 2,
    ];

    const distCountMap = new Map<string, number>();

    // Group events by their target anchor key (district code or province fallback)
    const buckets = new Map<
      string,
      Array<{
        event: ConcertEventDTO;
        baseX: number;
        baseY: number;
        matchedDistrict: string | null;
      }>
    >();

    for (const ev of zoomedProvinceEvents) {
      const normEventDist = normalizeThaiDistrictName(ev.venue.district);
      const matchedDist = normEventDist
        ? activeDistricts.find(
            (d) =>
              d.normalizedAmp === normEventDist ||
              d.normalizedAmp.includes(normEventDist) ||
              normEventDist.includes(d.normalizedAmp)
          )
        : undefined;

      const key = matchedDist ? matchedDist.code : "__province__";
      if (matchedDist) {
        distCountMap.set(
          matchedDist.code,
          (distCountMap.get(matchedDist.code) ?? 0) + 1
        );
      }

      const [baseX, baseY] = matchedDist
        ? matchedDist.centroid
        : fallbackCentroid;

      const bucket = buckets.get(key) ?? [];
      bucket.push({
        event: ev,
        baseX,
        baseY,
        matchedDistrict: matchedDist?.ampTh ?? null,
      });
      buckets.set(key, bucket);
    }

    const pins: Array<{
      event: ConcertEventDTO;
      x: number;
      y: number;
      matchedDistrict: string | null;
    }> = [];

    buckets.forEach((items) => {
      items.forEach((item, idx) => {
        const { dx, dy } = radialOffset(idx, items.length, transform.k);
        pins.push({
          event: item.event,
          x: item.baseX + dx,
          y: item.baseY + dy,
          matchedDistrict: item.matchedDistrict,
        });
      });
    });

    return { venuePins: pins, districtConcertCount: distCountMap };
  }, [
    selectedProvince,
    zoomedProvinceEvents,
    activeDistricts,
    provinceMap,
    transform.k,
  ]);

  // Chronological Artist Tour Stops & Curved Dashed Segments on D3 Projection
  const tourStops = useMemo(() => {
    if (!selectedTourArtist) return [];
    const lowerArtist = selectedTourArtist.trim().toLowerCase();
    return catalogEvents
      .filter((ev) => ev.artist.name.toLowerCase() === lowerArtist)
      .sort(
        (a, b) =>
          new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()
      );
  }, [catalogEvents, selectedTourArtist]);

  const tourProvinceSet = useMemo(
    () => new Set(tourStops.map((s) => s.venue.province)),
    [tourStops]
  );

  const tourBadgesByProvince = useMemo(() => {
    const map = new Map<string, number[]>();
    tourStops.forEach((stop, idx) => {
      const list = map.get(stop.venue.province) ?? [];
      list.push(idx + 1);
      map.set(stop.venue.province, list);
    });
    return map;
  }, [tourStops]);

  const tourSegments = useMemo(() => {
    if (tourStops.length < 2) return [];
    const segments: Array<{ id: string; d: string }> = [];

    for (let i = 0; i < tourStops.length - 1; i++) {
      const p1 = provinceMap.get(tourStops[i].venue.province);
      const p2 = provinceMap.get(tourStops[i + 1].venue.province);
      if (!p1 || !p2 || p1.provinceTh === p2.provinceTh) continue;

      segments.push({
        id: `${tourStops[i].id}-${tourStops[i + 1].id}`,
        d: buildCurvedRoutePath(
          p1.centroid[0],
          p1.centroid[1],
          p2.centroid[0],
          p2.centroid[1],
          i % 2 === 0 ? 1 : -1
        ),
      });
    }

    return segments;
  }, [tourStops, provinceMap]);

  const activeVenueEvent = useMemo(() => {
    if (!activeVenueEventId) return null;
    return (
      zoomedProvinceEvents.find((ev) => ev.id === activeVenueEventId) ?? null
    );
  }, [activeVenueEventId, zoomedProvinceEvents]);

  const handleVenuePinClick = (ev: ConcertEventDTO) => {
    if (activeVenueEventId === ev.id) {
      setActiveVenueEventId(null);
      onSelectVenue?.("");
    } else {
      setActiveVenueEventId(ev.id);
      onSelectVenue?.(ev.venue.name);
    }
  };

  const updateTooltip = (
    event: React.MouseEvent<SVGElement>,
    title: string,
    subtitle: string,
    count: number
  ) => {
    const container = viewportRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setTooltip({
      title,
      subtitle,
      count,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      containerWidth: rect.width,
    });
  };

  const invScale = 1 / Math.max(transform.k, 1);
  const isProvinceMode = Boolean(selectedProvince);

  return (
    /* Zone 3: Map Center */
    <section
      aria-label="แผนที่คอนเสิร์ตประเทศไทย"
      className={cn("h-full w-full", className)}
    >
      <div className="clay-card flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 p-2 sm:p-3">
        <div
          ref={viewportRef}
          className="clay-overworld-viewport relative flex min-h-0 flex-1 w-full items-center justify-center overflow-hidden rounded-[1.35rem]"
          onMouseLeave={() => {
            setHoveredProvince(null);
            setHoveredDistrictCode(null);
            setHoveredSubdistrictCode(null);
            setTooltip(null);
          }}
        >
          {/* TOP-LEFT HUD: Zero noise in default Country Mode; shown ONLY when zoomed in or Near Me active */}
          {isProvinceMode ||
          isLoadingDistricts ||
          (userLocation && userLocation.province) ||
          locationError ? (
            <div className="pointer-events-none absolute left-3 top-3 z-20 flex max-w-[78%] flex-col items-start gap-2">
              {isProvinceMode ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleBackToCountry}
                    className="clay-button-lime pointer-events-auto px-3 py-1.5 text-xs font-bold shadow-md"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    กลับภาพรวม
                  </button>

                  <span className="clay-card pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-zinc-100">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        isSubdistrictMode ? "bg-cyan-400" : "bg-[#FF5F1F]"
                      )}
                    />
                    {isSubdistrictMode && centerSubdistrict
                      ? `${centerSubdistrict.tamTh}, ${centerSubdistrict.ampTh}`
                      : selectedProvince}
                  </span>

                  {isLoadingDistricts ? (
                    <span className="clay-card pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400">
                      <Loader2 className="h-3 w-3 animate-spin text-[#FF5F1F]" />
                      กำลังโหลดเขต/อำเภอ...
                    </span>
                  ) : null}
                </div>
              ) : isLoadingDistricts ? (
                <span className="clay-card pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-zinc-400">
                  <Loader2 className="h-3 w-3 animate-spin text-[#FF5F1F]" />
                  กำลังโหลดเขต/อำเภอ...
                </span>
              ) : null}

              {userLocation && userLocation.province ? (
                <div className="clay-card pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-cyan-300">
                  <LocateFixed className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <span className="max-w-[200px] truncate sm:max-w-[300px]">
                    {userSubdistrictName ? `${userSubdistrictName}, ` : ""}
                    {userLocation.district ? `${userLocation.district}, ` : ""}
                    {userLocation.province}
                  </span>
                  {onClearLocation ? (
                    <button
                      type="button"
                      onClick={onClearLocation}
                      aria-label="ล้างพิกัดใกล้ฉัน"
                      className="ml-0.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/35"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              ) : null}

              {locationError ? (
                <div className="clay-card pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-[11px] font-medium text-amber-200">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>{locationError}</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* TOP-RIGHT HUD (Desktop ONLY): Compact Zoom Controls (Mobile uses pinch-to-zoom) */}
          <div className="clay-nav-capsule pointer-events-auto absolute right-3 top-3 z-20 hidden flex-col items-center gap-1 rounded-2xl p-1.5 md:flex">
            <button
              type="button"
              onClick={() => handleZoomBy(1.6)}
              aria-label="ซูมเข้า"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomBy(1 / 1.6)}
              aria-label="ซูมออก"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleBackToCountry}
              aria-label="รีเซ็ตมุมกล้อง"
              title="รีเซ็ตมุมกล้อง"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* BOTTOM-RIGHT HUD (Apple Maps style compact circular action stack) */}
          {!activeVenueEvent ? (
            <div className="pointer-events-none absolute bottom-3.5 right-3.5 z-50 flex flex-col items-end gap-2">
              {/* Zone 6: Overlay Layer (z-50) — Compact Artist Tour Popover */}
              {showTourPopover ? (
                <div className="clay-card pointer-events-auto z-50 w-60 rounded-2xl p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                      <Route className="h-3.5 w-3.5 text-[#FF5F1F]" />
                      เส้นทางทัวร์ศิลปิน
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTourPopover(false)}
                      aria-label="ปิดเมนูเส้นทางทัวร์"
                      className="cursor-pointer rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
                    {selectedTourArtist ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTourArtist("");
                          setShowTourPopover(false);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-rose-500/15 px-3 py-1.5 text-left text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
                      >
                        <span>ปิดเส้นทางทัวร์</span>
                        <X className="h-3 w-3" />
                      </button>
                    ) : null}

                    {availableArtists.map((artist) => {
                      const active = selectedTourArtist === artist;
                      return (
                        <button
                          key={artist}
                          type="button"
                          onClick={() => {
                            onSelectTourArtist(artist);
                            setShowTourPopover(false);
                          }}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs font-medium transition-colors",
                            active
                              ? "bg-[#FF5F1F]/20 font-bold text-[#FF8C5A]"
                              : "text-zinc-300 hover:bg-white/8 hover:text-white"
                          )}
                        >
                          <span className="truncate">{artist}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Circular Tour Path Button */}
              <button
                type="button"
                onClick={() => setShowTourPopover((prev) => !prev)}
                aria-label="เส้นทางทัวร์ศิลปิน"
                title="เส้นทางทัวร์ศิลปิน"
                className={cn(
                  "pointer-events-auto flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full shadow-md transition-all active:scale-95",
                  selectedTourArtist || showTourPopover
                    ? "clay-button-lime w-11 sm:w-auto sm:px-3.5"
                    : "clay-nav-capsule w-11 text-zinc-300 hover:text-white sm:w-auto sm:px-3.5"
                )}
              >
                <Route className="h-4.5 w-4.5 shrink-0" />
                <span className="hidden text-xs font-semibold sm:inline">
                  {selectedTourArtist || "เส้นทางทัวร์"}
                </span>
              </button>

              {/* Circular Near Me (GPS) Button */}
              {onRequestGps ? (
                <button
                  type="button"
                  onClick={onRequestGps}
                  disabled={isLocating}
                  aria-label="ใกล้ฉัน (GPS)"
                  title="ใกล้ฉัน (GPS)"
                  className={cn(
                    "pointer-events-auto flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full shadow-md transition-all active:scale-95 disabled:opacity-70",
                    userLocation
                      ? "clay-button-lime w-11 sm:w-auto sm:px-3.5"
                      : "clay-nav-capsule w-11 text-zinc-200 hover:text-[#FF5F1F] sm:w-auto sm:px-3.5"
                  )}
                >
                  {isLocating ? (
                    <Loader2 className="h-4.5 w-4.5 shrink-0 animate-spin text-[#FF5F1F]" />
                  ) : (
                    <LocateFixed className="h-4.5 w-4.5 shrink-0 text-[#FF5F1F]" />
                  )}
                  <span className="hidden text-xs font-bold sm:inline">
                    {isLocating ? "กำลังจับพิกัด..." : "ใกล้ฉัน"}
                  </span>
                </button>
              ) : null}
            </div>
          ) : null}

                {/* Subtle Center '+' Crosshair Reticle when zoomed in (k >= 2.4) */}
                {transform.k >= CROSSHAIR_THRESHOLD ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 opacity-45"
                  >
                      <div className="relative h-5 w-5">
                      <span className="absolute left-1/2 top-0 h-5 w-[1.5px] -translate-x-1/2 rounded-full bg-[#FF5F1F]" />
                      <span className="absolute left-0 top-1/2 h-[1.5px] w-5 -translate-y-1/2 rounded-full bg-[#FF5F1F]" />
                    </div>
                  </div>
                ) : null}

                {/* Loading / Error State */}
                {!provincesGeo && !geoError ? (
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="h-12 w-12 animate-pulse rounded-2xl bg-[#FF5F1F]/25" />
                    <p className="text-xs font-semibold text-zinc-400">
                      กำลังโหลดแผนที่ประเทศไทย...
                    </p>
                  </div>
                ) : geoError ? (
                  <div className="flex max-w-xs flex-col items-center gap-3 px-5 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
                      <AlertCircle className="h-6 w-6" />
                    </div>
                    <p className="text-xs font-semibold leading-relaxed text-rose-300">
                      {geoError}
                    </p>
                    <ClayButton
                      variant="lime"
                      size="sm"
                      onClick={() => {
                        cachedProvincesGeo = null;
                        setGeoError(null);
                        setReloadNonce((n) => n + 1);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      ลองโหลดใหม่
                    </ClayButton>
                  </div>
                ) : (
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                    preserveAspectRatio="xMidYMid meet"
                    data-viewport={`${Math.round(viewportSize.width)}x${Math.round(viewportSize.height)}`}
                    role="img"
                    aria-label="แผนที่ประเทศไทย 77 จังหวัดและขอบเขตอำเภอ สามารถลากและซูมได้อิสระ"
                    className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
                  >
                    <defs>
                      <filter
                        id="d3-clay-shadow"
                        x="-10%"
                        y="-10%"
                        width="125%"
                        height="125%"
                      >
                        <feDropShadow
                          dx="0"
                          dy="6"
                          stdDeviation="6"
                          floodColor="#000000"
                          floodOpacity="0.55"
                        />
                      </filter>
                      <filter
                        id="d3-pin-shadow"
                        x="-40%"
                        y="-40%"
                        width="180%"
                        height="180%"
                      >
                        <feDropShadow
                          dx="0"
                          dy="3"
                          stdDeviation="2.5"
                          floodColor="#000000"
                          floodOpacity="0.6"
                        />
                      </filter>
                      <linearGradient
                        id="d3-tour-grad"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor="#FF5F1F" />
                        <stop offset="50%" stopColor="#EC4899" />
                        <stop offset="100%" stopColor="#8B5CF6" />
                      </linearGradient>
                    </defs>

                    {/* D3 Zoom/Pan Transform Group */}
                    <g transform={transform.toString()}>
                      {/* LAYER 1: 77 Province Polygons */}
                      <g filter="url(#d3-clay-shadow)">
                        {provinceEntries.map((entry) => {
                          const count = provinceCounts[entry.provinceTh] ?? 0;
                          const isSelected =
                            selectedProvince === entry.provinceTh;
                          const isHovered =
                            hoveredProvince === entry.provinceTh;
                          const isOnTour = tourProvinceSet.has(
                            entry.provinceTh
                          );
                          const isDimmed = isProvinceMode && !isSelected;

                          let fill = "#1E1E26";
                          if (isSelected) {
                            fill = "#F97316";
                          } else if (isOnTour) {
                            fill = isHovered ? "#A78BFA" : "#8B5CF6";
                          } else if (count > 0) {
                            fill = isHovered ? "#FF7A45" : "#FF5F1F";
                          } else if (isHovered) {
                            fill = "#2B2B36";
                          }

                          return (
                            <path
                              key={entry.id}
                              d={entry.d}
                              fill={fill}
                              fillOpacity={isDimmed ? 0.25 : 1}
                              stroke={isSelected ? "#FDBA74" : "#09090B"}
                              strokeWidth={
                                isSelected
                                  ? 2.2 * invScale
                                  : isHovered
                                    ? 1.6 * invScale
                                    : 0.95 * invScale
                              }
                              className="cursor-pointer transition-colors duration-150"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleProvinceClick(entry.provinceTh);
                              }}
                              onMouseEnter={(e) => {
                                setHoveredProvince(entry.provinceTh);
                                if (!isSelected) {
                                  const meta = getProvinceByThaiName(
                                    entry.provinceTh
                                  );
                                  updateTooltip(
                                    e,
                                    entry.provinceTh,
                                    meta?.region ?? "",
                                    count
                                  );
                                }
                              }}
                              onMouseMove={(e) => {
                                if (!isSelected) {
                                  const meta = getProvinceByThaiName(
                                    entry.provinceTh
                                  );
                                  updateTooltip(
                                    e,
                                    entry.provinceTh,
                                    meta?.region ?? "",
                                    count
                                  );
                                }
                              }}
                              onMouseLeave={() => {
                                setHoveredProvince((prev) =>
                                  prev === entry.provinceTh ? null : prev
                                );
                              }}
                            />
                          );
                        })}
                      </g>

                      {/* LAYER 2: Real District Polygons (ONLY for Single Active Province) */}
                      {isProvinceMode && activeDistricts.length > 0 ? (
                        <g>
                          {activeDistricts.map((dist) => {
                            const distCount =
                              districtConcertCount.get(dist.code) ?? 0;
                            const isDistHovered =
                              hoveredDistrictCode === dist.code;
                            const isUserDistrict =
                              Boolean(userLocation?.district) &&
                              userLocation?.province === selectedProvince &&
                              isSameThaiDistrict(
                                dist.ampTh,
                                userLocation.district
                              );

                            let fill = "#1B1B24";
                            if (distCount > 0) {
                              fill = isDistHovered ? "#FF7A45" : "#FF5F1F";
                            } else if (isUserDistrict) {
                              fill = "#0E3A4A";
                            } else if (isDistHovered) {
                              fill = "#282834";
                            }

                            return (
                              <g key={dist.code}>
                                <path
                                  d={dist.d}
                                  fill={fill}
                                  stroke={isUserDistrict ? "#06B6D4" : "#09090B"}
                                  strokeWidth={
                                    (isUserDistrict ? 2.4 : 1.3) * invScale
                                  }
                                  className="cursor-pointer transition-colors duration-150"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    // Smoothly zoom camera directly into the clicked district
                                    flyToDistrictBounds(dist.bounds);
                                    // If this district has concerts, also spotlight its first venue pin
                                    const pin = venuePins.find(
                                      (p) => p.matchedDistrict === dist.ampTh
                                    );
                                    if (pin) {
                                      handleVenuePinClick(pin.event);
                                    }
                                  }}
                                  onMouseEnter={(e) => {
                                    setHoveredDistrictCode(dist.code);
                                    updateTooltip(
                                      e,
                                      dist.ampTh,
                                      `จ.${selectedProvince}`,
                                      distCount
                                    );
                                  }}
                                  onMouseMove={(e) => {
                                    updateTooltip(
                                      e,
                                      dist.ampTh,
                                      `จ.${selectedProvince}`,
                                      distCount
                                    );
                                  }}
                                  onMouseLeave={() => {
                                    setHoveredDistrictCode((prev) =>
                                      prev === dist.code ? null : prev
                                    );
                                  }}
                                />

                                {/* Crisp Thai District Name Label (inverse scaled, smart density in BKK) */}
                                {!isSubdistrictMode &&
                                (selectedProvince !== "กรุงเทพมหานคร" ||
                                  transform.k >= 4.5 ||
                                  distCount > 0 ||
                                  isUserDistrict ||
                                  isDistHovered) ? (
                                  <text
                                    x={dist.centroid[0]}
                                    y={dist.centroid[1]}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fontSize={
                                      (selectedProvince === "กรุงเทพมหานคร" &&
                                      transform.k < 6
                                        ? 8.5
                                        : 10) * invScale
                                    }
                                    fontWeight={
                                      distCount > 0 || isUserDistrict ? 700 : 500
                                    }
                                    fill={
                                      isUserDistrict
                                        ? "#0369A1"
                                        : distCount > 0
                                          ? "#162404"
                                          : "#3F495E"
                                    }
                                    stroke="#FFFFFF"
                                    strokeWidth={2.2 * invScale}
                                    paintOrder="stroke"
                                    className="pointer-events-none select-none"
                                  >
                                    {dist.ampTh}
                                  </text>
                                ) : null}
                              </g>
                            );
                          })}
                        </g>
                      ) : null}

                      {/* LAYER 2.5: Level-3 Bangkok-Metro Sub-Districts (แขวง/ตำบล) when k >= 10 */}
                      {isSubdistrictMode && activeSubdistricts.length > 0 ? (
                        <g>
                          {activeSubdistricts.map((sub) => {
                            const isSubHovered =
                              hoveredSubdistrictCode === sub.code;
                            const isUserSub =
                              Boolean(userSubdistrictName) &&
                              sub.tamTh === userSubdistrictName;

                            return (
                              <g key={sub.code}>
                                <path
                                  d={sub.d}
                                  fill={
                                    isUserSub
                                      ? "rgba(14, 165, 233, 0.16)"
                                      : isSubHovered
                                        ? "rgba(163, 230, 53, 0.22)"
                                        : "transparent"
                                  }
                                  stroke={isUserSub ? "#0284C7" : "#64748B"}
                                  strokeOpacity={isUserSub ? 0.9 : 0.48}
                                  strokeWidth={
                                    (isUserSub ? 1.4 : 0.85) * invScale
                                  }
                                  strokeDasharray={
                                    isUserSub
                                      ? undefined
                                      : `${3 * invScale} ${2.2 * invScale}`
                                  }
                                  className="cursor-pointer transition-colors duration-150"
                                  onMouseEnter={(e) => {
                                    setHoveredSubdistrictCode(sub.code);
                                    updateTooltip(
                                      e,
                                      sub.tamTh,
                                      `${sub.ampTh} • จ.${selectedProvince}`,
                                      0
                                    );
                                  }}
                                  onMouseMove={(e) => {
                                    updateTooltip(
                                      e,
                                      sub.tamTh,
                                      `${sub.ampTh} • จ.${selectedProvince}`,
                                      0
                                    );
                                  }}
                                  onMouseLeave={() => {
                                    setHoveredSubdistrictCode((prev) =>
                                      prev === sub.code ? null : prev
                                    );
                                  }}
                                />

                                {/* Subtle Thai Sub-District Label (tam_th) */}
                                <text
                                  x={sub.centroid[0]}
                                  y={sub.centroid[1]}
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                  fontSize={8.5 * invScale}
                                  fontWeight={isUserSub ? 700 : 500}
                                  fill={isUserSub ? "#0369A1" : "#475569"}
                                  stroke="#FFFFFF"
                                  strokeWidth={2 * invScale}
                                  paintOrder="stroke"
                                  className="pointer-events-none select-none"
                                >
                                  {sub.tamTh}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      ) : null}

                      {/* LAYER 3: Animated Artist Tour Path (Curved Dashed Bezier Routes) */}
                      {tourSegments.length > 0 ? (
                        <g className="pointer-events-none">
                          {tourSegments.map((seg) => (
                            <g key={seg.id}>
                              <path
                                d={seg.d}
                                fill="none"
                                stroke="#A3E635"
                                strokeWidth={6 * invScale}
                                strokeLinecap="round"
                                strokeOpacity={0.35}
                              />
                              <path
                                d={seg.d}
                                fill="none"
                                stroke="url(#d3-tour-grad)"
                                strokeWidth={3 * invScale}
                                strokeLinecap="round"
                                strokeDasharray={`${8 * invScale} ${6 * invScale}`}
                                className="tour-route-dash"
                              />
                            </g>
                          ))}
                        </g>
                      ) : null}

                      {/* LAYER 4: Country Mode Floating Overworld Music Pins & Tour Stop Badges */}
                      {!isProvinceMode ? (
                        <g>
                          {activeProvinces.map(([provName, count], idx) => {
                            const entry = provinceMap.get(provName);
                            if (!entry) return null;

                            const stopNumbers =
                              tourBadgesByProvince.get(provName);
                            const isTourStop = Boolean(stopNumbers?.length);

                            return (
                              <g
                                key={`country-pin-${provName}`}
                                transform={`translate(${entry.centroid[0]}, ${entry.centroid[1]}) scale(${invScale})`}
                                className="cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleProvinceClick(provName);
                                }}
                                onMouseEnter={(e) => {
                                  setHoveredProvince(provName);
                                  const meta = getProvinceByThaiName(provName);
                                  updateTooltip(
                                    e,
                                    provName,
                                    meta?.region ?? "",
                                    count
                                  );
                                }}
                                onMouseMove={(e) => {
                                  const meta = getProvinceByThaiName(provName);
                                  updateTooltip(
                                    e,
                                    provName,
                                    meta?.region ?? "",
                                    count
                                  );
                                }}
                              >
                                <g
                                  className="overworld-pin-bob"
                                  style={{
                                    animationDelay: `${idx * 0.22}s`,
                                  }}
                                  filter="url(#d3-pin-shadow)"
                                >
                                  {isTourStop ? (
                                    <g>
                                      <circle
                                        r={13}
                                        fill="#F97316"
                                        stroke="#FFFFFF"
                                        strokeWidth={2.4}
                                      />
                                      <text
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        fill="#FFFFFF"
                                        fontSize={
                                          stopNumbers!.length > 1 ? 8.5 : 11
                                        }
                                        fontWeight={800}
                                      >
                                        {stopNumbers!.join(",")}
                                      </text>
                                    </g>
                                  ) : (
                                    <g>
                                      <path
                                        d="M -4 9 L 0 16 L 4 9 Z"
                                        fill="#65A30D"
                                      />
                                      <rect
                                        x={-19}
                                        y={-13}
                                        width={38}
                                        height={23}
                                        rx={11.5}
                                        fill="#FFFFFF"
                                        stroke="#9EE617"
                                        strokeWidth={2.3}
                                      />
                                      <circle
                                        cx={-7}
                                        cy={-1.5}
                                        r={5}
                                        fill="#A3E635"
                                      />
                                      <text
                                        x={-7}
                                        y={-1}
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        fill="#162404"
                                        fontSize={7.5}
                                        fontWeight={800}
                                      >
                                        ♪
                                      </text>
                                      <text
                                        x={7.5}
                                        y={-1}
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        fill="#1B2232"
                                        fontSize={10.5}
                                        fontWeight={800}
                                      >
                                        {count}
                                      </text>
                                    </g>
                                  )}
                                </g>
                              </g>
                            );
                          })}
                        </g>
                      ) : null}

                      {/* LAYER 5: Province Mode Coral/Red Tactile Venue Pins */}
                      {isProvinceMode && venuePins.length > 0 ? (
                        <g>
                          {venuePins.map(({ event, x, y }) => {
                            const isActive =
                              activeVenueEventId === event.id ||
                              selectedVenueName === event.venue.name;
                            const shortVenue =
                              event.venue.name.length > 16
                                ? `${event.venue.name.slice(0, 15)}…`
                                : event.venue.name;

                            return (
                              <g
                                key={`venue-pin-${event.id}`}
                                transform={`translate(${x}, ${y}) scale(${invScale * (isActive ? 1.12 : 1)})`}
                                className="cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleVenuePinClick(event);
                                }}
                                filter="url(#d3-pin-shadow)"
                              >
                                {/* Coral/Red Pin Pointer */}
                                <path
                                  d="M -4.5 7 L 0 15 L 4.5 7 Z"
                                  fill={isActive ? "#1B2232" : "#E11D48"}
                                />
                                <rect
                                  x={-52}
                                  y={-17}
                                  width={104}
                                  height={25}
                                  rx={12.5}
                                  fill={isActive ? "#1B2232" : "#F43F5E"}
                                  stroke="#FFFFFF"
                                  strokeWidth={2.2}
                                />
                                <circle
                                  cx={-38}
                                  cy={-4.5}
                                  r={5.5}
                                  fill="#FFFFFF"
                                />
                                <text
                                  x={-38}
                                  y={-4}
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                  fill="#E11D48"
                                  fontSize={8}
                                  fontWeight={800}
                                >
                                  ♪
                                </text>
                                <text
                                  x={8}
                                  y={-4}
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                  fill="#FFFFFF"
                                  fontSize={9}
                                  fontWeight={700}
                                >
                                  {shortVenue}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      ) : null}
                      {/* LAYER 5.5: Multi-Day Special Event Festival Pins */}
                      {specialEventPins.length > 0 ? (
                        <g>
                          {specialEventPins.map(({ event: ev, x, y }) => {
                            const shortTitle =
                              ev.title.length > 16
                                ? `${ev.title.slice(0, 15)}…`
                                : ev.title;
                            return (
                              <g
                                key={`special-${ev.id}`}
                                transform={`translate(${x}, ${y}) scale(${invScale})`}
                                className="cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenSpecialEvent?.(ev);
                                }}
                              >
                                <circle
                                  r={11}
                                  fill="#EC4899"
                                  fillOpacity={0.28}
                                  className="radar-pulse-ring"
                                />
                                <g transform="translate(0, -18)" filter="url(#d3-pin-shadow)">
                                  <rect
                                    x={-54}
                                    y={-12}
                                    width={108}
                                    height={22}
                                    rx={11}
                                    fill="#18181F"
                                    stroke="#EC4899"
                                    strokeWidth={1.6}
                                  />
                                  <text
                                    x={-42}
                                    y={-1}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fill="#F472B6"
                                    fontSize={9}
                                    fontWeight={800}
                                  >
                                    ★
                                  </text>
                                  <text
                                    x={6}
                                    y={-1}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fill="#FFFFFF"
                                    fontSize={8.5}
                                    fontWeight={700}
                                  >
                                    {shortTitle}
                                  </text>
                                </g>
                                <circle
                                  r={5.5}
                                  fill="#EC4899"
                                  stroke="#FFFFFF"
                                  strokeWidth={2}
                                />
                              </g>
                            );
                          })}
                        </g>
                      ) : null}

                      {/* LAYER 6: Glowing Pulsing GPS Radar Pin ("คุณอยู่ที่นี่") */}
                      {userProjectedPoint ? (
                        <g
                          transform={`translate(${userProjectedPoint[0]}, ${userProjectedPoint[1]}) scale(${invScale})`}
                          className="pointer-events-none"
                        >
                          <circle
                            r={16}
                            fill="#38BDF8"
                            fillOpacity={0.35}
                            className="radar-pulse-ring"
                          />
                          <circle
                            r={8.5}
                            fill="#0EA5E9"
                            stroke="#FFFFFF"
                            strokeWidth={2.8}
                            filter="url(#d3-pin-shadow)"
                          />
                          <g transform="translate(0, -21)">
                            <rect
                              x={-36}
                              y={-10}
                              width={72}
                              height={18}
                              rx={9}
                              fill="#0369A1"
                              stroke="#FFFFFF"
                              strokeWidth={1.6}
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              y={-1}
                              fill="#FFFFFF"
                              fontSize={8.5}
                              fontWeight={700}
                            >
                              คุณอยู่ที่นี่
                            </text>
                          </g>
                        </g>
                      ) : null}
                    </g>
                  </svg>
                )}

                {/* Floating Claymorphism Tooltip */}
                {tooltip && !activeVenueEvent ? (
                  <div
                    role="status"
                    className="clay-card pointer-events-none absolute z-30 min-w-[136px] -translate-x-1/2 -translate-y-full rounded-2xl px-3.5 py-2 text-center"
                    style={{
                      left: `${Math.min(
                        Math.max(tooltip.x, 76),
                        Math.max(76, tooltip.containerWidth - 76)
                      )}px`,
                      top: `${Math.max(tooltip.y - 14, 62)}px`,
                    }}
                  >
                    <p className="text-xs font-bold text-[#1B2232]">
                      {tooltip.title} •{" "}
                      <span
                        className={
                          tooltip.count > 0
                            ? "text-[#4D7C0F]"
                            : "text-[#7A8396]"
                        }
                      >
                        {tooltip.count} งาน
                      </span>
                    </p>
                    {tooltip.subtitle ? (
                      <p className="mt-0.5 text-[10px] text-[#647087]">
                        {tooltip.subtitle}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {/* Active Artist Tour Banner HUD */}
                {selectedTourArtist &&
                tourStops.length > 0 &&
                !activeVenueEvent ? (
                  <div className="clay-card absolute bottom-3.5 left-3.5 z-20 flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-full py-1.5 pl-2 pr-3 sm:max-w-md">
                    <span className="clay-nav-active inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
                      <Route className="h-3.5 w-3.5 text-[#162404]" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-xs font-bold text-[#1B2232]">
                        {selectedTourArtist}
                      </p>
                      <p className="text-[10px] text-[#4D7C0F]">
                        {tourProvinceSet.size} จังหวัด • {tourStops.length} งาน
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTourArtist("")}
                      aria-label="ปิดเส้นทางทัวร์"
                      className="ml-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F2F4F8] text-[#475569] hover:bg-[#E4E9F2]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}

                {/* Zone 6: Overlay Layer (z-50) — Floating RPG Venue HUD Card */}
                {activeVenueEvent ? (
                  <div className="clay-card absolute bottom-3 left-3 right-3 z-50 rounded-3xl p-4 sm:left-4 sm:right-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                          <Music2 className="h-3 w-3" />
                          VENUE PIN
                        </span>
                        <h3 className="truncate text-base font-bold text-[#1B2232]">
                          {activeVenueEvent.artist.name}
                        </h3>
                        <p className="truncate text-xs font-semibold text-[#3F495E]">
                          {activeVenueEvent.venue.name}
                          {activeVenueEvent.venue.district
                            ? ` • ${activeVenueEvent.venue.district}`
                            : ""}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A647A]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-[#78BE0C]" />
                            {thaiDateFormatter.format(
                              new Date(activeVenueEvent.eventDate)
                            )}
                          </span>
                          {activeVenueEvent.timeText ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-[#78BE0C]" />
                              {activeVenueEvent.timeText}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <FavoriteButton eventId={activeVenueEvent.id} size="sm" />
                        <button
                          type="button"
                          onClick={() => {
                            setActiveVenueEventId(null);
                            onSelectVenue?.("");
                          }}
                          aria-label="ปิดการ์ดสถานที่"
                          className="cursor-pointer rounded-full bg-[#F2F4F8] p-1.5 text-[#647087] hover:bg-[#E4E9F2] hover:text-[#1B2232]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <ClayButton
                        href={buildGoogleMapsUrl(
                          activeVenueEvent.venue.name,
                          activeVenueEvent.venue.district,
                          activeVenueEvent.venue.province
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="lime"
                        size="sm"
                        className="flex-1"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        เปิดนำทาง Google Maps
                      </ClayButton>

                      {activeVenueEvent.posterUrl ? (
                        <ClayButton
                          type="button"
                          variant="neutral"
                          size="sm"
                          onClick={() =>
                            setLightboxPoster({
                              url: activeVenueEvent.posterUrl!,
                              title: activeVenueEvent.artist.name,
                              subtitle: `${activeVenueEvent.venue.name} • จ.${activeVenueEvent.venue.province}`,
                            })
                          }
                        >
                          <ImageIcon className="h-3.5 w-3.5 text-[#65A30D]" />
                          ดูโปสเตอร์
                        </ClayButton>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

        {/* Clean 1-Line Horizontal Province Quick-Jump Strip */}
        {activeProvinces.length > 0 ? (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-1 pb-1 pt-2.5">
            <button
              type="button"
              onClick={handleBackToCountry}
              className={cn(
                "shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-all",
                !selectedProvince
                  ? "clay-nav-active"
                  : "bg-[#F2F4F8] text-[#5A647A] hover:text-[#1B2232]"
              )}
            >
              ทั่วไทย ({totalMatchingEvents})
            </button>
            {activeProvinces.map(([provinceName, count]) => {
              const active = selectedProvince === provinceName;
              return (
                <button
                  key={provinceName}
                  type="button"
                  onClick={() => handleProvinceClick(provinceName)}
                  className={cn(
                    "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-all",
                    active
                      ? "clay-nav-active"
                      : "bg-[#F2F4F8] text-[#475569] hover:text-[#1B2232]"
                  )}
                >
                  <span>{provinceName}</span>
                  <span className="text-[10px] opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {lightboxPoster ? (
        <PosterLightbox
          posterUrl={lightboxPoster.url}
          title={lightboxPoster.title}
          subtitle={lightboxPoster.subtitle}
          onClose={() => setLightboxPoster(null)}
        />
      ) : null}
    </section>
  );
}
