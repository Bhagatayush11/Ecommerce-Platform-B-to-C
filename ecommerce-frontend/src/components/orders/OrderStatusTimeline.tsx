import { AlertCircle, Check, Circle, XCircle } from "lucide-react";
import {
  ORDER_LIFECYCLE_STEPS,
  ORDER_STATUS_LABELS,
  resolveOrderTimelineDescription,
} from "../../constants/orders.constants";
import type { OrderStatus, OrderStatusHistoryEntry } from "../../types/orders";

interface OrderStatusTimelineProps {
  currentStatus: OrderStatus;
  history: OrderStatusHistoryEntry[];
}

type TimelineStepState = "COMPLETED" | "CURRENT" | "UPCOMING" | "TERMINAL_ERROR";

interface TimelineStep {
  key: string;
  status: OrderStatus;
  label: string;
  description: string;
  timestamp: string | null;
  state: TimelineStepState;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function sortHistoryChronologically(
  history: OrderStatusHistoryEntry[],
): OrderStatusHistoryEntry[] {
  return [...history].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 0;
    return timeA - timeB;
  });
}

function buildTimelineSteps(
  currentStatus: OrderStatus,
  history: OrderStatusHistoryEntry[],
): TimelineStep[] {
  const sorted = sortHistoryChronologically(history);
  const latestEntryByStatus = new Map<OrderStatus, OrderStatusHistoryEntry>();
  for (const entry of sorted) {
    latestEntryByStatus.set(entry.newStatus, entry);
  }

  const isErrorTerminal =
    currentStatus === "CANCELLED" || currentStatus === "FAILED";
  const currentLifecycleIndex = ORDER_LIFECYCLE_STEPS.indexOf(currentStatus);

  // Determine the furthest standard lifecycle step reached from history or current status.
  let maxReachedIndex = currentLifecycleIndex;
  for (const entry of sorted) {
    const idx = ORDER_LIFECYCLE_STEPS.indexOf(entry.newStatus);
    if (idx > maxReachedIndex) {
      maxReachedIndex = idx;
    }
  }

  const steps: TimelineStep[] = ORDER_LIFECYCLE_STEPS.map((status, index) => {
    const entry = latestEntryByStatus.get(status);
    let state: TimelineStepState;

    if (isErrorTerminal) {
      state = index <= maxReachedIndex ? "COMPLETED" : "UPCOMING";
    } else if (currentLifecycleIndex >= 0) {
      if (index < currentLifecycleIndex) {
        state = "COMPLETED";
      } else if (index === currentLifecycleIndex) {
        state = "CURRENT";
      } else {
        state = "UPCOMING";
      }
    } else {
      state = entry ? "COMPLETED" : "UPCOMING";
    }

    const label = ORDER_STATUS_LABELS[status] ?? status;
    const description =
      state === "UPCOMING"
        ? "Pending upcoming step"
        : resolveOrderTimelineDescription(status, entry?.reason);

    return {
      key: entry?.id ?? status,
      status,
      label,
      description,
      timestamp: entry ? entry.createdAt : null,
      state,
    };
  });

  if (isErrorTerminal) {
    const terminalEntry = latestEntryByStatus.get(currentStatus);
    steps.push({
      key: terminalEntry?.id ?? currentStatus,
      status: currentStatus,
      label: ORDER_STATUS_LABELS[currentStatus] ?? currentStatus,
      description: resolveOrderTimelineDescription(
        currentStatus,
        terminalEntry?.reason,
      ),
      timestamp: terminalEntry?.createdAt ?? null,
      state: "TERMINAL_ERROR",
    });
  }

  return steps;
}

export function OrderStatusTimeline({
  currentStatus,
  history,
}: OrderStatusTimelineProps) {
  const steps = buildTimelineSteps(currentStatus, history);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-950">Order Tracking</h2>
      <ol className="mt-5">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const nextStep = steps[index + 1];
          const isCompleted =
            step.state === "COMPLETED" || step.state === "CURRENT";
          const isCurrent = step.state === "CURRENT";
          const isError = step.state === "TERMINAL_ERROR";
          const connectorCompleted =
            isCompleted &&
            nextStep &&
            (nextStep.state === "COMPLETED" || nextStep.state === "CURRENT");

          return (
            <li
              aria-current={isCurrent || isError ? "step" : undefined}
              className="relative flex gap-4 pb-6 last:pb-0"
              key={step.key}
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[0.875rem] top-7 bottom-0 w-0.5 -translate-x-1/2 ${
                    connectorCompleted ? "bg-emerald-900" : "bg-slate-200"
                  }`}
                />
              )}

              <span
                aria-hidden="true"
                className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isError
                    ? "bg-rose-700 text-white ring-4 ring-rose-100"
                    : isCurrent
                      ? "bg-emerald-900 text-white ring-4 ring-emerald-100"
                      : isCompleted
                        ? "bg-emerald-900 text-white"
                        : "border-2 border-slate-300 bg-white text-slate-400"
                }`}
              >
                {isError ? (
                  step.status === "CANCELLED" ? (
                    <XCircle className="size-4" />
                  ) : (
                    <AlertCircle className="size-4" />
                  )
                ) : isCompleted ? (
                  <Check className="size-4 stroke-[2.5]" />
                ) : (
                  <Circle className="size-2.5 fill-current" />
                )}
              </span>

              <div
                className={`min-w-0 flex-1 rounded-xl ${
                  isCurrent
                    ? "bg-emerald-50/70 px-3.5 py-2.5 -mt-1.5 ring-1 ring-emerald-200/70"
                    : isError
                      ? "bg-rose-50/70 px-3.5 py-2.5 -mt-1.5 ring-1 ring-rose-200/70"
                      : "pt-0.5"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      isError
                        ? "text-rose-900"
                        : isCompleted
                          ? "text-emerald-950"
                          : "text-slate-500"
                    }`}
                  >
                    {step.label}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-emerald-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      Current
                    </span>
                  )}
                  {step.timestamp && (
                    <span className="text-xs text-slate-500">
                      {formatDateTime(step.timestamp)}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-0.5 text-sm ${
                    isError
                      ? "text-rose-800"
                      : isCompleted
                        ? "text-slate-600"
                        : "text-slate-400"
                  }`}
                >
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
