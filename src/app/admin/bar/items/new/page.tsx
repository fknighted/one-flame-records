import MenuItemForm from "@/components/MenuItemForm";
import { getAdminBar } from "@/lib/business";
import { adminBarHref } from "@/lib/business-choice";
import { createMenuItem } from "../actions";

export default async function NewMenuItemPage({ searchParams }: { searchParams: Promise<{ bar?: string }> }) {
  const { bar } = await searchParams;
  const { business } = await getAdminBar(bar);
  const back = adminBarHref("/admin/bar/items", business);
  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <p className="text-[14px] mb-2">
          <a href={back} className="studio-link inline-flex min-h-[44px] items-center">← Menu Items</a>
        </p>
        <p className="studio-label mb-1">{business.name}</p>
        <h1 className="studio-page-title">New Menu Item</h1>
      </div>
      <MenuItemForm action={createMenuItem} mode="create" businessId={business.id} allowsGaming={business.allowsGaming} backHref={back} />
    </div>
  );
}
