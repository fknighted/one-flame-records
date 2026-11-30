import Link from "next/link";
import { adminBarHref, type Business } from "@/lib/business-choice";

/**
 * Owner bar pages show one bar at a time. This row picks which one; the
 * coloured edge matches that bar's band on the till.
 */
export default function AdminBarPicker({
  bars,
  current,
  path,
  extra,
}: {
  bars: Business[];
  current: Business;
  path: string;
  extra?: Record<string, string | undefined>;
}) {
  return (
    <nav aria-label="Choose a bar" className="flex flex-wrap items-center gap-2">
      <span className="studio-label mr-1">Bar</span>
      {bars.map((b) => {
        const active = b.id === current.id;
        return (
          <Link
            key={b.id}
            href={adminBarHref(path, b, extra)}
            aria-current={active ? "page" : undefined}
            className={[
              "studio-focus inline-flex min-h-[44px] items-center px-4 text-[14px] font-semibold border",
              active ? "bg-raised text-paper border-muted" : "text-muted border-line hover:text-paper",
            ].join(" ")}
            style={{ borderLeft: `6px solid ${b.accentColor}` }}
          >
            {b.name}
          </Link>
        );
      })}
    </nav>
  );
}
