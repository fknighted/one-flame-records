import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminBusinesses } from "@/lib/business";
import { getCashDay } from "@/lib/cash-data";
import { isIsoDate } from "@/lib/salon";
import { currentTradingDate, shiftTradingPeriod, tradingDateLabel } from "@/lib/trading-day";
import CashDrawer from "@/components/CashDrawer";
import { ReopenDayForm } from "@/components/CashDrawerForms";
import {
  ownerCancelCashMovement, ownerCorrectCashFloat, ownerCountCashDay, ownerOpenCashDay, ownerRecordCashMovement, ownerReopenCashDay,
} from "../../actions";

export const dynamic = "force-dynamic";

/** Owner view of one business's drawer on any trading day that has started. */
export default async function OwnerCashDayPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ day?: string }>;
}) {
  const { slug } = await params;
  const { day: asked } = await searchParams;
  const { businesses } = await getAdminBusinesses();
  const business = businesses.find((b) => b.slug === slug);
  if (!business) notFound();
  const today = currentTradingDate(business.dayEndHour);
  const day = isIsoDate(asked) && asked <= today ? asked : today;
  const view = await getCashDay(business, day);
  const earlier = shiftTradingPeriod(day, "day", -1);
  const later = shiftTradingPeriod(day, "day", 1);
  const base = `/admin/reports/${business.slug}/cash`;
  return (
    <CashDrawer
      view={view} businessName={business.name} dayEndHour={business.dayEndHour} tradingDate={day} today={today} basePath={base}
      salesLabel={business.kind === "bar" ? "Cash paid on tabs (Game Time included once, on the tab)" : "Cash payments for services"}
      actions={{
        open: ownerOpenCashDay.bind(null, business.id), move: ownerRecordCashMovement.bind(null, business.id),
        cancel: ownerCancelCashMovement.bind(null, business.id), correct: ownerCorrectCashFloat.bind(null, business.id),
        count: ownerCountCashDay.bind(null, business.id),
      }}
      closedNote={
        <div className="studio-card space-y-2">
          <p className="text-[15px]">This day is closed. As the owner you can reopen it; the count is kept and your reason is recorded.</p>
          <ReopenDayForm action={ownerReopenCashDay} businessId={business.id} tradingDate={day} />
        </div>
      }
      navigation={
        <div className="flex flex-wrap gap-2 mt-3">
          <Link href={`/admin/reports/${business.slug}?period=day&day=${day}`} className="studio-btn studio-btn-sm studio-btn-secondary">Report for this day</Link>
          <Link href={`${base}?day=${earlier}`} className="studio-btn studio-btn-sm studio-btn-secondary">← {tradingDateLabel(earlier)}</Link>
          {later <= today && <Link href={`${base}?day=${later}`} className="studio-btn studio-btn-sm studio-btn-secondary">{tradingDateLabel(later)} →</Link>}
        </div>
      }
    />
  );
}
