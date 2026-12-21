import { CheckCircle2, Clock } from "lucide-react";
import { ORDER_STATUS_LABELS } from "../../constants/orders.constants";
import type { OrderStatus, OrderStatusHistoryEntry } from "../../types/orders";
import { OrderStatusBadge } from "./OrderStatusBadge";

interface OrderStatusTimelineProps {
  currentStatus: OrderStatus;
  history: OrderStatusHistoryEntry[];
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function OrderStatusTimeline({
  currentStatus,
  history,
}: OrderStatusTimelineProps) {
  if (history.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-950">Order status</h2>
        <div className="mt-4 flex items-center gap-3">
          <Clock aria-hidden="true" className="size-4 text-emerald-800" />
          <OrderStatusBadge status={currentStatus} />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-950">
        Order status history
      </h2>
      <ol className="mt-5 space-y-5 border-l-2 border-emerald-100 pl-5">
        {history.map((entry, index) => {
          const isLatest = index === history.length - 1;
          return (
            <li className="relative" key={entry.id}>
              <span
                aria-hidden="true"
                className={`absolute -left-[1.65rem] top-0.5 flex size-4 items-center justify-center rounded-full ${
                  isLatest
                    ? "bg-emerald-900 text-white"
                    : "border-2 border-emerald-300 bg-white"
                }`}
              >
                {isLatest && <CheckCircle2 className="size-3" />}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <OrderStatusBadge status={entry.newStatus} />
                <span className="text-xs text-slate-500">
                  {formatDateTime(entry.createdAt)}
                </span>
              </div>
              {entry.reason && (
                <p className="mt-1.5 text-sm text-slate-600">{entry.reason}</p>
              )}
              {entry.previousStatus && (
                <p className="mt-0.5 text-xs text-slate-400">
                  From {ORDER_STATUS_LABELS[entry.previousStatus]}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
