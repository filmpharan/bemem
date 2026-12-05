import { Suspense } from "react";
import { connection } from "next/server";
import { ConcertExplorer } from "@/components/events/ConcertExplorer";
import { ClayCard } from "@/components/ui/ClayCard";
import { parseTimeframe, queryFilteredEvents } from "@/lib/events-query";
import { querySpecialEvents } from "@/lib/special-events-query";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function HomeExplorerLoader({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;

  const province = firstParam(params.province).trim();
  const district = firstParam(params.district).trim();
  const q = firstParam(params.q).trim();
  const timeframe = parseTimeframe(firstParam(params.timeframe));

  const hasInitialFilters =
    Boolean(province) || Boolean(district) || Boolean(q) || timeframe !== "all";

  const [initialData, fullCatalogData, specialEvents] = await Promise.all([
    queryFilteredEvents({
      province: province || undefined,
      district: district || undefined,
      q: q || undefined,
      timeframe,
    }),
    hasInitialFilters ? queryFilteredEvents({}) : Promise.resolve(null),
    querySpecialEvents(),
  ]);

  const catalogEvents = fullCatalogData
    ? fullCatalogData.events
    : initialData.events;

  return (
    <ConcertExplorer
      initialData={initialData}
      catalogEvents={catalogEvents}
      specialEvents={specialEvents}
      initialFilters={{ province, district, q, timeframe }}
    />
  );
}

export default function HomePage({ searchParams }: HomePageProps) {
  return (
    <Suspense
      fallback={
        <ClayCard padding="lg" className="text-center text-sm text-[#647087]">
          กำลังโหลดแผนที่และตารางคอนเสิร์ต...
        </ClayCard>
      }
    >
      <HomeExplorerLoader searchParams={searchParams} />
    </Suspense>
  );
}
