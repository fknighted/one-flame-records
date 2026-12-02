import { createServiceClient } from "@/lib/supabase/server";
import { requireBarAccess } from "@/lib/business";
import { jamaicaTime } from "@/lib/bar/pos";
import { currentTradingDate, periodBounds } from "@/lib/trading-day";
import { startSession } from "./actions";
import StartSessionForm from "./StartSessionForm";
import EndSessionButton from "./EndSessionButton";
import SessionTimer from "./SessionTimer";

export default async function SessionsPage() {
  const { business } = await requireBarAccess();
  if (!business.allowsGaming) {
    return (
      <div className="studio-empty max-w-lg">
        <p className="studio-empty-title">No gaming at {business.name}</p>
        <p className="text-[15px] text-muted">Game sessions are only run where gaming is offered.</p>
      </div>
    );
  }
  const supabase = createServiceClient();

  // Stage 4: this bar's trading day (5 a.m. to 5 a.m.), Monday–Sunday week and
  // calendar month. Gaming money is counted once, through the Game Time line
  // on the paid tab, so sessions are shown as counts here, never as money.
  const today = currentTradingDate(business.dayEndHour);
  const [dayB, weekB, monthB] = (["day", "week", "month"] as const).map((p) => periodBounds(p, today, business.dayEndHour));
  const ended = (b: { start: Date; end: Date }) => supabase
    .from("game_sessions")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .gte("ended_at", b.start.toISOString())
    .lt("ended_at", b.end.toISOString());

  const [
    { data: activeSessions },
    { data: todaySessions },
    { count: weekCount },
    { count: monthCount },
  ] = await Promise.all([
    supabase
      .from("game_sessions")
      .select("id, started_at, station, duration_type, price_jmd")
      .eq("business_id", business.id)
      .is("ended_at", null)
      .order("started_at"),
    supabase
      .from("game_sessions")
      .select("id, started_at, ended_at, duration_type, station")
      .eq("business_id", business.id)
      .gte("ended_at", dayB.start.toISOString())
      .lt("ended_at", dayB.end.toISOString())
      .order("ended_at", { ascending: false }),
    ended(weekB),
    ended(monthB),
  ]);

  // Shape active sessions for the client-side timer
  const timerSessions = (activeSessions ?? []).map(s => ({
    id:            s.id,
    started_at:    s.started_at,
    station:       s.station,
    duration_type: s.duration_type,
    price_jmd:     s.price_jmd,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="studio-page-title">Game Sessions</h1>
      </div>

      {/* Session counts — not money. The money is in each paid tab's Game Time line. */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {[
          { label: "Finished today", value: todaySessions?.length ?? 0 },
          { label: "This week (Mon–Sun)", value: weekCount ?? 0 },
          { label: "This month", value: monthCount ?? 0 },
        ].map((c) => (
          <div key={c.label} className="studio-stat">
            <p className="studio-stat-label">{c.label}</p>
            <p className="studio-stat-value text-[32px]">{c.value}</p>
            <p className="text-[13px] text-muted">sessions</p>
          </div>
        ))}
      </div>
      <p className="-mt-3 studio-hint">Charge game time on the customer&apos;s tab. Money is counted once, when the tab is paid, not from these sessions.</p>

      {/* Active sessions — live countdown timer */}
      <section>
        <h2 className="studio-label mb-3">
          Active ({activeSessions?.length ?? 0})
        </h2>

        {!activeSessions?.length ? (
          <div className="studio-empty">
            <p className="studio-empty-body">No active sessions</p>
          </div>
        ) : (
          <div className="space-y-3">
            <SessionTimer sessions={timerSessions} />
            {/* End session buttons — separate from timer so they can be server-rendered */}
            <div className="space-y-2">
              {activeSessions.map(s => (
                <div key={s.id} className="studio-card flex items-center gap-3 !py-2.5">
                  <div className="flex-1 min-w-0">
                    <p className="text-paper text-[14px] [overflow-wrap:anywhere]">
                      Drop-in
                      {s.station && <span className="ml-1">· {s.station}</span>}
                    </p>
                  </div>
                  <EndSessionButton sessionId={s.id} />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Today's completed sessions */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="studio-label">
            Completed Today ({todaySessions?.length ?? 0})
          </h2>
        </div>

        {!todaySessions?.length ? (
          <div className="studio-empty">
            <p className="studio-empty-body">No sessions completed today</p>
          </div>
        ) : (
          <div className="studio-table-wrap">
            <table className="studio-table min-w-[420px]">
              <thead>
                <tr>
                  <th>Station</th>
                  <th className="is-num">Start</th>
                  <th className="is-num">End</th>
                  <th>Length</th>
                </tr>
              </thead>
              <tbody>
                {todaySessions.map(s => (
                  <tr key={s.id}>
                    <td className="text-muted">{s.station ?? "—"}</td>
                    <td className="is-num studio-figures text-muted">{jamaicaTime(s.started_at)}</td>
                    <td className="is-num studio-figures text-muted">{s.ended_at ? jamaicaTime(s.ended_at) : "—"}</td>
                    <td className="text-muted">{s.duration_type ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Start session form */}
      <section>
        <h2 className="studio-label mb-3">
          Start Session
        </h2>
        <StartSessionForm action={startSession.bind(null, business.id)} />
      </section>
    </div>
  );
}
