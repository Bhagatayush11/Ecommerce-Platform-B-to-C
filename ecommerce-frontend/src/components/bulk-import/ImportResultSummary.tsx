import { CheckCircle2, XCircle, SkipForward, RotateCcw } from "lucide-react";
import { IMPORT_STATUS_BADGE_CLASSES } from "../../constants/bulk-import.constants";
import type { BulkImportJob } from "../../types/bulk-import";
import { Button } from "../common/Button";

interface ImportResultSummaryProps {
  job: BulkImportJob;
  onStartNew: () => void;
}

export function ImportResultSummary({
  job,
  onStartNew,
}: ImportResultSummaryProps) {
  const badgeClass =
    IMPORT_STATUS_BADGE_CLASSES[job.status] ?? "bg-slate-100 text-slate-700";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-slate-950">
              Import report: {job.fileName}
            </h2>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
            >
              {job.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Completed{" "}
            {job.completedAt
              ? new Date(job.completedAt).toLocaleString()
              : "just now"}
          </p>
        </div>

        <Button onClick={onStartNew} size="sm" variant="secondary">
          <RotateCcw aria-hidden="true" className="size-4" />
          New import
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 aria-hidden="true" className="size-4" />
            Successfully imported / updated
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-950">
            {job.successfulRows}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
            <XCircle aria-hidden="true" className="size-4" />
            Failed
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-rose-950">
            {job.failedRows}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <SkipForward aria-hidden="true" className="size-4" />
            Skipped
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {job.skippedRows}
          </p>
        </div>
      </div>

      {job.errorMessage && (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {job.errorMessage}
        </p>
      )}
    </div>
  );
}
