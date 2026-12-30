import {
  AlertTriangle,
  CheckCircle2,
  CopyCheck,
  FileWarning,
  Layers,
} from "lucide-react";
import type { BulkImportJob } from "../../types/bulk-import";

interface ImportValidationSummaryProps {
  job: BulkImportJob;
}

export function ImportValidationSummary({ job }: ImportValidationSummaryProps) {
  const stats = [
    {
      label: "Total rows",
      value: job.totalRows,
      icon: Layers,
      className: "border-slate-200 bg-white text-slate-900",
    },
    {
      label: "Valid",
      value: job.validRows,
      icon: CheckCircle2,
      className: "border-emerald-200 bg-emerald-50 text-emerald-900",
    },
    {
      label: "Invalid",
      value: job.invalidRows,
      icon: FileWarning,
      className: "border-rose-200 bg-rose-50 text-rose-900",
    },
    {
      label: "Duplicates",
      value: job.duplicateRows,
      icon: CopyCheck,
      className: "border-amber-200 bg-amber-50 text-amber-900",
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ className, icon: Icon, label, value }) => (
          <div className={`rounded-2xl border p-4 ${className}`} key={label}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide opacity-80">
                {label}
              </span>
              <Icon aria-hidden="true" className="size-4 opacity-80" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {job.requiresManualReview && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-amber-700"
          />
          <div>
            <p className="font-semibold">Manual review required for PDF rows</p>
            <p className="mt-0.5 text-amber-900">
              One or more rows were extracted with uncertain formatting (confidence:{" "}
              <span className="font-semibold">
                {job.extractionConfidence ?? "LOW"}
              </span>
              ). Review and approve them before importing.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
