import { LoaderCircle } from "lucide-react";
import type { BulkImportJob } from "../../types/bulk-import";

interface ImportProgressProps {
  job: BulkImportJob;
}

export function ImportProgress({ job }: ImportProgressProps) {
  const processed = job.successfulRows + job.failedRows + job.skippedRows;
  const percent =
    job.totalRows > 0 ? Math.min(100, Math.round((processed / job.totalRows) * 100)) : 0;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
      <div className="flex items-center gap-3">
        <LoaderCircle
          aria-hidden="true"
          className="size-6 animate-spin text-emerald-700"
        />
        <div>
          <h3 className="text-base font-semibold text-slate-950">
            Processing bulk import ({job.status})
          </h3>
          <p className="text-sm text-slate-600">
            Importing products in batches via existing product and inventory
            services…
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex justify-between text-xs font-semibold text-slate-700">
          <span>
            {processed} / {job.totalRows} rows processed
          </span>
          <span>{percent}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-emerald-700 transition-all"
            style={{ width: `${Math.max(8, percent)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
