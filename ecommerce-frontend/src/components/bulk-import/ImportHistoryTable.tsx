import { IMPORT_STATUS_BADGE_CLASSES } from "../../constants/bulk-import.constants";
import type { BulkImportJob } from "../../types/bulk-import";
import { Pagination } from "../common/Pagination";

interface ImportHistoryTableProps {
  jobs: BulkImportJob[];
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSelectJob: (jobId: string) => void;
}

export function ImportHistoryTable({
  jobs,
  onPageChange,
  onSelectJob,
  page,
  totalPages,
}: ImportHistoryTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">Import history</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Rows</th>
              <th className="px-4 py-3">Success / Failed / Skipped</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.length === 0 ? (
              <tr>
                <td
                  className="px-4 py-8 text-center text-sm text-slate-500"
                  colSpan={7}
                >
                  No bulk import jobs yet.
                </td>
              </tr>
            ) : (
              jobs.map((job) => {
                const badgeClass =
                  IMPORT_STATUS_BADGE_CLASSES[job.status] ??
                  "bg-slate-100 text-slate-700";
                return (
                  <tr className="hover:bg-slate-50" key={job.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {job.fileName}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                      {job.fileType}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {job.totalRows}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs">
                      <span className="font-semibold text-emerald-700">
                        {job.successfulRows}
                      </span>{" "}
                      /{" "}
                      <span className="font-semibold text-rose-700">
                        {job.failedRows}
                      </span>{" "}
                      /{" "}
                      <span className="font-semibold text-slate-600">
                        {job.skippedRows}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        className="text-xs font-semibold text-emerald-800 hover:underline"
                        onClick={() => onSelectJob(job.id)}
                        type="button"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="border-t border-slate-200 px-4 py-3">
          <Pagination
            onPageChange={onPageChange}
            page={page}
            totalPages={totalPages}
          />
        </div>
      )}
    </div>
  );
}
