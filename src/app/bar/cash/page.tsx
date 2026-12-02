import { requireBarAccess } from "@/lib/business";
import { getCashDay } from "@/lib/cash-data";
import { currentTradingDate, previousTradingDate } from "@/lib/trading-day";
import CashDrawer from "@/components/CashDrawer";
import {
  barCancelCashMovement, barCorrectCashFloat, barCountCashDay, barOpenCashDay, barRecordCashMovement,
} from "./actions";

export const dynamic = "force-dynamic";

/** The bar's cash drawer for today's trading day (5 a.m. to 5 a.m.) or the one before, for a late count. */
export default async function BarCashPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { business } = await requireBarAccess();
  const { day } = await searchParams;
  const today = currentTradingDate(business.dayEndHour);
  const tradingDate = day === "previous" ? previousTradingDate(today) : today;
  const view = await getCashDay(business, tradingDate);
  return (
    <CashDrawer
      view={view} businessName={business.name} dayEndHour={business.dayEndHour} tradingDate={tradingDate} today={today}
      basePath="/bar/cash" salesLabel="Cash paid on tabs (Game Time included once, on the tab)"
      actions={{ open: barOpenCashDay.bind(null, business.id), move: barRecordCashMovement.bind(null, business.id), cancel: barCancelCashMovement.bind(null, business.id), correct: barCorrectCashFloat.bind(null, business.id), count: barCountCashDay.bind(null, business.id) }}
    />
  );
}
