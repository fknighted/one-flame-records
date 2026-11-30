import { createServiceClient } from "@/lib/supabase/server";
import { getAdminBar } from "@/lib/business";
import { adminBarHref, FLAMES_LOUNGE_ID } from "@/lib/business-choice";
import AdminBarPicker from "@/components/AdminBarPicker";
import CopyItemsForm, { type CopyRow } from "./CopyItemsForm";

/**
 * Owner screen: copy common menu items from Flames Lounge to another bar as a
 * starting point. Shows a preview of what will be created before anything is saved.
 */
export default async function CopyMenuItemsPage({ searchParams }: { searchParams: Promise<{ bar?: string }> }) {
  const { bar } = await searchParams;
  const { business: target, bars } = await getAdminBar(bar);
  const source = bars.find((b) => b.id === FLAMES_LOUNGE_ID)!;
  const back = adminBarHref("/admin/bar/items", target);
  const others = bars.filter((b) => b.id !== source.id);

  if (target.id === source.id) {
    return (
      <div className="space-y-6 max-w-3xl">
        <h1 className="studio-page-title">Copy menu items</h1>
        <p className="text-[15px] text-muted">Pick the bar to copy {source.name} items to.</p>
        <AdminBarPicker bars={others} current={others[0] ?? target} path="/admin/bar/items/copy" />
      </div>
    );
  }

  const supabase = createServiceClient();
  const [{ data: sourceItems }, { data: copies }] = await Promise.all([
    supabase.from("pos_items")
      .select("id, name, category, price_jmd, cost_jmd, stock_quantity, bottle_parent_id")
      .eq("business_id", source.id).eq("is_active", true)
      .order("category").order("sort_order", { nullsFirst: false }).order("name"),
    supabase.from("pos_items").select("copied_from_item_id").eq("business_id", target.id).not("copied_from_item_id", "is", null),
  ]);
  const copied = new Set((copies ?? []).map((c) => c.copied_from_item_id));
  const rows: CopyRow[] = (sourceItems ?? [])
    .filter((i) => i.category !== "game_time" || target.allowsGaming)
    .map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      priceJmd: i.price_jmd,
      costJmd: i.cost_jmd,
      tracked: i.stock_quantity !== null,
      isBottle: i.bottle_parent_id !== null,
      alreadyCopied: copied.has(i.id),
    }));

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-[14px] mb-2">
          <a href={back} className="studio-link inline-flex min-h-[44px] items-center">← {target.name} menu</a>
        </p>
        <p className="studio-label mb-1">{target.name}</p>
        <h1 className="studio-page-title">Copy items from {source.name}</h1>
        <p className="text-[15px] text-muted mt-2 max-w-2xl">
          Tick the items {target.name} also sells. Each becomes a separate {target.name} item with its own price and stock.
          Prices and costs are copied as a starting point you can change. Stock starts at 0.
          No tabs, sales, restocks or regulars are copied, and items already copied are skipped.
          {!target.allowsGaming && " Game Time is not offered here, so it is not listed."}
        </p>
      </div>
      {others.length > 1 && <AdminBarPicker bars={others} current={target} path="/admin/bar/items/copy" />}
      <CopyItemsForm sourceId={source.id} targetId={target.id} targetName={target.name} rows={rows} />
    </div>
  );
}
