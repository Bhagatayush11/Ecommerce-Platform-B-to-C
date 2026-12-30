import {
  BULK_IMPORT_FIELD_META,
  DUPLICATE_POLICIES,
} from "../../constants/bulk-import.constants";
import type {
  BulkImportDuplicatePolicy,
  BulkImportJob,
  ColumnMapping,
} from "../../types/bulk-import";
import { Button } from "../common/Button";

interface ImportColumnMapperProps {
  job: BulkImportJob;
  mapping: ColumnMapping;
  selectedSheet: string;
  duplicatePolicy: BulkImportDuplicatePolicy;
  updateInventoryOnDuplicate: boolean;
  onMappingChange: (next: ColumnMapping) => void;
  onSheetChange: (sheet: string) => void;
  onDuplicatePolicyChange: (policy: BulkImportDuplicatePolicy) => void;
  onUpdateInventoryChange: (value: boolean) => void;
  onValidate: () => void;
  validating: boolean;
}

export function ImportColumnMapper({
  duplicatePolicy,
  job,
  mapping,
  onDuplicatePolicyChange,
  onMappingChange,
  onSheetChange,
  onUpdateInventoryChange,
  onValidate,
  selectedSheet,
  updateInventoryOnDuplicate,
  validating,
}: ImportColumnMapperProps) {
  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">
            Map columns & import rules
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Match columns from <span className="font-medium">{job.fileName}</span>{" "}
            ({job.totalRows} rows) to product fields.
          </p>
        </div>

        {job.availableSheets && job.availableSheets.length > 1 && (
          <div className="flex items-center gap-2">
            <label
              className="text-xs font-semibold text-slate-700"
              htmlFor="sheet-select"
            >
              Worksheet
            </label>
            <select
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              id="sheet-select"
              onChange={(e) => onSheetChange(e.target.value)}
              value={selectedSheet}
            >
              {job.availableSheets.map((sheet) => (
                <option key={sheet} value={sheet}>
                  {sheet}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {BULK_IMPORT_FIELD_META.map((meta) => (
          <div
            className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
            key={meta.field}
          >
            <label
              className="flex items-center justify-between text-xs font-semibold text-slate-800"
              htmlFor={`map-${meta.field}`}
            >
              <span>
                {meta.label}
                {meta.required && <span className="ml-1 text-rose-600">*</span>}
              </span>
              <span className="font-normal text-slate-500">{meta.hint}</span>
            </label>
            <select
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              id={`map-${meta.field}`}
              onChange={(e) =>
                onMappingChange({
                  ...mapping,
                  [meta.field]: e.target.value || undefined,
                })
              }
              value={mapping[meta.field] ?? ""}
            >
              <option value="">— Not mapped —</option>
              {job.availableColumns.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="border-t border-slate-200 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Duplicate SKU handling
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {DUPLICATE_POLICIES.map((policy) => {
            const active = duplicatePolicy === policy.value;
            return (
              <label
                className={`cursor-pointer rounded-xl border p-3.5 transition ${
                  active
                    ? "border-emerald-600 bg-emerald-50/70"
                    : "border-slate-200 hover:border-slate-300"
                }`}
                key={policy.value}
              >
                <div className="flex items-center gap-2">
                  <input
                    checked={active}
                    className="accent-emerald-700"
                    name="duplicatePolicy"
                    onChange={() => onDuplicatePolicyChange(policy.value)}
                    type="radio"
                    value={policy.value}
                  />
                  <span className="text-sm font-semibold text-slate-900">
                    {policy.label}
                  </span>
                </div>
                <p className="mt-1.5 pl-6 text-xs text-slate-600">
                  {policy.description}
                </p>
              </label>
            );
          })}
        </div>

        {duplicatePolicy === "UPDATE" && (
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              checked={updateInventoryOnDuplicate}
              className="accent-emerald-700"
              onChange={(e) => onUpdateInventoryChange(e.target.checked)}
              type="checkbox"
            />
            Also add stock quantity via Inventory service when updating existing
            products
          </label>
        )}
      </div>

      <div className="flex justify-end">
        <Button loading={validating} onClick={onValidate}>
          Validate products
        </Button>
      </div>
    </div>
  );
}
