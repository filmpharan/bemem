import { cn } from "@/lib/utils";

export interface CardMenuPlaceholderProps {
  zoneNumber: 5 | 6 | 7 | 8 | 9;
  title: string;
  subtitle?: string;
  className?: string;
}

export function CardMenuPlaceholder({
  zoneNumber,
  title,
  subtitle = "พื้นที่วางฟีเจอร์ / เมนู (รอจัดองค์ประกอบ)",
  className,
}: CardMenuPlaceholderProps) {
  return (
    <section
      aria-label={`${title} (Zone ${zoneNumber})`}
      className={cn("select-none space-y-2", className)}
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold tracking-wide text-zinc-400">
            [{zoneNumber}]
          </span>
          <h3 className="text-sm font-extrabold tracking-tight text-zinc-200">
            {title}
          </h3>
        </div>
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#FF5F1F]/70"
          aria-hidden="true"
        />
      </div>

      <div className="flex min-h-[84px] items-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-3 transition-colors duration-300 ease-out hover:border-white/18">
        <p className="text-xs text-zinc-500">{subtitle}</p>
      </div>
    </section>
  );
}
