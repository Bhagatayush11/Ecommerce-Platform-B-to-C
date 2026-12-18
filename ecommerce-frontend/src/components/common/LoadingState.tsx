import { LoaderCircle } from "lucide-react";

interface LoadingStateProps {
  label?: string;
}

interface LoadingSkeletonProps {
  lines?: number;
}

export function LoadingState({ label = "Loading" }: LoadingStateProps) {
  return (
    <div
      aria-label={label}
      className="flex items-center justify-center gap-2 py-8 text-sm font-medium text-slate-600"
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-5 animate-spin text-emerald-800"
      />
      <span>{label}</span>
    </div>
  );
}

export function LoadingSkeleton({ lines = 3 }: LoadingSkeletonProps) {
  return (
    <div aria-label="Loading content" className="animate-pulse space-y-3" role="status">
      <span className="sr-only">Loading content</span>
      {Array.from({ length: lines }, (_, index) => (
        <div
          aria-hidden="true"
          className={`h-4 rounded-full bg-slate-200 ${index === lines - 1 ? "w-2/3" : "w-full"}`}
          key={index}
        />
      ))}
    </div>
  );
}
