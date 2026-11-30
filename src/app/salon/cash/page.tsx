import { requireSalonAccess } from "@/lib/business";
import { getCashDay } from "@/lib/cash-data";
import { currentTradingDate, previousTradingDate } from "@/lib/trading-day";
import CashDrawer from "@/components/CashDrawer";
import {
  salonCancelCashMovement, salonCorrectCashFloat, salonCountCashDay, salonOpenCashDay, salonRecordCashMovement,
} from "./actions";

export const dynamic = "force-dynamic";

/** The salon's cash drawer for today (midnight to midnight) or the day before, for a late count. */
export default async function SalonCashPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { business } = await requireSalonAccess();
  const { day } = await searchParams;
  const today = currentTradingDate(business.dayEndHour);
  const tradingDate = day === "previous" ? previousTradingDate(today) : today;
  const view = await getCashDay(business, tradingDate);
  return (
    <CashDrawer
      view={view} businessName={business.name} dayEndHour={business.dayEndHour} tradingDate={tradingDate} today={today}
      basePath="/salon/cash" salesLabel="Cash payments for services"
      actions={{ open: salonOpenCashDay, move: salonRecordCashMovement, cancel: salonCancelCashMovement, correct: salonCorrectCashFloat, count: salonCountCashDay }}
    />
  );
}
