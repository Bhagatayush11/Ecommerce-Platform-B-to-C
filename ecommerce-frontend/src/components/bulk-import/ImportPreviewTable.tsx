import { AlertCircle, CheckCircle2, Pencil } from "lucide-react";
import { useState } from "react";
import { IMPORT_STATUS_BADGE_CLASSES } from "../../constants/bulk-import.constants";
import type { BulkImportRow } from "../../types/bulk-import";
import { Button } from "../common/Button";
import { Pagination } from "../common/Pagination";

interface ImportPreviewTableProps {
  rows: BulkImportRow[];
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  onSaveCorrection?: (
    rowNumber: number,
    data: Record<string, unknown>,
    reviewApproved?: boolean,
  ) => void;
  readOnly?: boolean;
}

export function ImportPreviewTable({
  onPageChange,
  onSaveCorrection,
  page,
  readOnly = false,
  rows,
  total,
  totalPages,
}: ImportPreviewTableProps) {
  const [editingRow, setEditingRow] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});

  function startEdit(row: BulkImportRow) {
    const source = row.mappedData ?? row.rawData;
    setEditingRow(row.rowNumber);
    setDraft({
      name: String(source.name ?? ""),
      sku: String(source.sku ?? ""),
      price: String(source.price ?? ""),
      category: String(source.category ?? ""),
      stockQuantity: String(source.stockQuantity ?? ""),
    });
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Preview rows ({total})
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Row</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Issues / Notes</th>
              {!readOnly && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const source = row.mappedData ?? row.rawData;
              const isEditing = editingRow === row.rowNumber;
              const badgeClass =
                IMPORT_STATUS_BADGE_CLASSES[row.status] ??
                "bg-slate-100 text-slate-700";

              return (
                <tr className="hover:bg-slate-50/70" key={row.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                    #{row.rowNumber}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                    >
                      {row.status}
                    </span>
                    {row.needsReview && !row.reviewApproved && (
                      <span className="ml-1.5 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Review
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-900">
                    {isEditing ? (
                      <input
                        className="w-40 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        onChange={(e) =>
                          setDraft({ ...draft, name: e.target.value })
                        }
                        value={draft.name}
                      />
                    ) : (
                      String(source.name ?? "—")
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-800">
                    {isEditing ? (
                      <input
                        className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        onChange={(e) =>
                          setDraft({ ...draft, sku: e.target.value })
                        }
                        value={draft.sku}
                      />
                    ) : (
                      String(source.sku ?? row.sku ?? "—")
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-800">
                    {isEditing ? (
                      <input
                        className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        onChange={(e) =>
                          setDraft({ ...draft, price: e.target.value })
                        }
                        value={draft.price}
                      />
                    ) : (
                      String(source.price ?? "—")
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {isEditing ? (
                      <input
                        className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        onChange={(e) =>
                          setDraft({ ...draft, category: e.target.value })
                        }
                        value={draft.category}
                      />
                    ) : (
                      String(source.category ?? source.categoryId ?? "—")
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">
                    {isEditing ? (
                      <input
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        onChange={(e) =>
                          setDraft({ ...draft, stockQuantity: e.target.value })
                        }
                        value={draft.stockQuantity}
                      />
                    ) : (
                      String(source.stockQuantity ?? "—")
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs">
                    {row.validationErrors.length > 0 ? (
                      <ul className="space-y-1 text-rose-700">
                        {row.validationErrors.map((err, idx) => (
                          <li className="flex items-start gap-1" key={idx}>
                            <AlertCircle
                              aria-hidden="true"
                              className="mt-0.5 size-3.5 shrink-0"
                            />
                            <span>
                              <strong>{err.field}:</strong> {err.message}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : row.errorMessage ? (
                      <span className="text-rose-700">{row.errorMessage}</span>
                    ) : row.warnings.length > 0 ? (
                      <span className="text-amber-800">
                        {row.warnings.join(" • ")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        OK
                      </span>
                    )}
                  </td>
                  {!readOnly && (
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            onClick={() => {
                              onSaveCorrection?.(
                                row.rowNumber,
                                {
                                  name: draft.name,
                                  sku: draft.sku,
                                  price: draft.price,
                                  category: draft.category,
                                  stockQuantity:
                                    draft.stockQuantity !== ""
                                      ? draft.stockQuantity
                                      : undefined,
                                },
                                true,
                              );
                              setEditingRow(null);
                            }}
                            size="sm"
                          >
                            Save
                          </Button>
                          <Button
                            onClick={() => setEditingRow(null)}
                            size="sm"
                            variant="ghost"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <button
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                          onClick={() => startEdit(row)}
                          type="button"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                          Edit
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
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
