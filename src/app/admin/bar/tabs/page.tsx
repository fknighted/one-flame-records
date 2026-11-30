import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import { formatJmd, jamaicaDateTime } from "@/lib/bar/pos";
import AdminBarPicker from "@/components/AdminBarPicker";
import { getAdminBar } from "@/lib/business";
import { adminBarHref } from "@/lib/business-choice";

const STATUS_LABELS: Record<string, string> = {
  open:   "Open",
  closed: "Closed",
  voided: "Voided",
};

const PAYMENT_LABELS: Record<string, string> = {
  cash:  "Cash",
  card:  "Card",
  comp:  "Comp",
};

export default async function OrderHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; bar?: string }>;
}) {
  const { status, bar } = await searchParams;
  const { business, bars } = await getAdminBar(bar);
  const supabase = createServiceClient();

  let query = supabase
    .from("pos_tabs")
    .select("*")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(200);

  if (status && status !== "all") query = query.eq("status", status);

  const { data: tabs } = await query;

  // Comps are given free, not sales (Frank, 29 November): shown on their own line.
  const closed = (tabs ?? []).filter((t) => t.status === "closed");
  const totalRevenue = closed.filter((t) => t.payment_method !== "comp").reduce((sum, t) => sum + (t.total_jmd ?? 0), 0);
  const totalComp = closed.filter((t) => t.payment_method === "comp").reduce((sum, t) => sum + (t.total_jmd ?? 0), 0);

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <p className="studio-label mb-1">{business.name}</p>
        <h1 className="studio-page-title">Order History</h1>
      </div>

      <AdminBarPicker bars={bars} current={business} path="/admin/bar/tabs" extra={{ status }} />

      {/* Filter */}
      <div className="flex flex-wrap gap-2">
        {[
          { value: "all",    label: "All" },
          { value: "open",   label: "Open" },
          { value: "closed", label: "Closed" },
          { value: "voided", label: "Voided" },
        ].map((s) => (
          <Link
            key={s.value}
            href={adminBarHref("/admin/bar/tabs", business, { status: s.value === "all" ? undefined : s.value })}
            className={[
              "studio-focus inline-flex min-h-[44px] items-center px-4 text-[14px] font-semibold",
              (status ?? "all") === s.value
                ? "bg-raised text-paper border border-muted"
                : "text-muted border border-line hover:text-paper",
            ].join(" ")}
          >
            {s.label}
          </Link>
        ))}

        {(totalRevenue > 0 || totalComp > 0) && (
          <span className="ml-auto text-[14px] text-muted self-center">
            Paid sales shown: <span className="studio-money">{formatJmd(totalRevenue)}</span>
            {totalComp > 0 && <> · Given free (comp): {formatJmd(totalComp)}</>}
          </span>
        )}
      </div>

      {!tabs?.length ? (
        <p className="text-[15px] text-muted">No tabs found.</p>
      ) : (
        <div className="studio-table-wrap">
          <table className="studio-table min-w-[560px]">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Opened</th>
                <th>Status</th>
                <th>Payment</th>
                <th className="is-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {tabs.map((tab) => (
                <tr key={tab.id} className="is-link">
                  <td className="font-semibold [overflow-wrap:anywhere]">
                    {tab.name}
                    {tab.notes && <p className="text-[13px] font-normal text-muted">{tab.notes}</p>}
                  </td>
                  <td className="studio-figures text-muted">
                    {jamaicaDateTime(tab.created_at)}
                  </td>
                  <td>
                    <span className={tab.status === "open" ? "studio-chip studio-chip-ok" : "studio-chip studio-chip-neutral"}>
                      {STATUS_LABELS[tab.status] ?? tab.status}
                    </span>
                  </td>
                  <td className="text-muted">
                    {tab.payment_method ? PAYMENT_LABELS[tab.payment_method] : "—"}
                  </td>
                  <td className="is-num">
                    <span className="studio-money">{formatJmd(tab.total_jmd ?? 0)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
