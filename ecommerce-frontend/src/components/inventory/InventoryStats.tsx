import { AlertTriangle, Boxes, PackageCheck, PackageX } from "lucide-react";

interface InventoryStatsProps {
  totalRecords: number | undefined;
  pageAvailableStock: number;
  lowStockCount: number | undefined;
  outOfStockCount: number | undefined;
  isLoading: boolean;
}

export function InventoryStats({
  isLoading,
  lowStockCount,
  outOfStockCount,
  pageAvailableStock,
  totalRecords,
}: InventoryStatsProps) {
  const cards = [
    {
      label: "Total inventory records",
      value: isLoading ? "—" : (totalRecords ?? "—"),
      icon: Boxes,
      tone: "bg-emerald-50 text-emerald-900",
    },
    {
      label: "Available (current page)",
      value: isLoading ? "—" : pageAvailableStock,
      icon: PackageCheck,
      tone: "bg-emerald-50 text-emerald-900",
    },
    {
      label: "Low-stock products",
      value: isLoading ? "—" : (lowStockCount ?? "—"),
      icon: AlertTriangle,
      tone: "bg-amber-50 text-amber-800",
    },
    {
      label: "Out-of-stock products",
      value: isLoading ? "—" : (outOfStockCount ?? "—"),
      icon: PackageX,
      tone: "bg-rose-50 text-rose-800",
    },
  ];

  return (
    <section
      aria-label="Inventory summary"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map(({ icon: Icon, label, tone, value }) => (
        <article
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          key={label}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-600">{label}</p>
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
            >
              <Icon aria-hidden="true" className="size-5" />
            </span>
          </div>
          <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
            {value}
          </p>
        </article>
      ))}
    </section>
  );
}
