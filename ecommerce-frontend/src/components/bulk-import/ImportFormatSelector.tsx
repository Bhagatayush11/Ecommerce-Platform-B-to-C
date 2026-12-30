import { FileSpreadsheet, FileText, FileCode2 } from "lucide-react";
import { BULK_IMPORT_FORMATS } from "../../constants/bulk-import.constants";
import type { BulkImportFileType } from "../../types/bulk-import";

interface ImportFormatSelectorProps {
  selected?: BulkImportFileType | null;
}

const ICONS = {
  XLSX: FileSpreadsheet,
  XLS: FileSpreadsheet,
  XML: FileCode2,
  PDF: FileText,
} as const;

export function ImportFormatSelector({ selected }: ImportFormatSelectorProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {BULK_IMPORT_FORMATS.map((format) => {
        const Icon = ICONS[format.type];
        const isActive = selected === format.type;
        return (
          <div
            className={`rounded-2xl border p-4 transition ${
              isActive
                ? "border-emerald-600 bg-emerald-50/70"
                : "border-slate-200 bg-white"
            }`}
            key={format.type}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex size-9 items-center justify-center rounded-xl ${
                  isActive
                    ? "bg-emerald-700 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {format.label}
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              {format.description}
            </p>
          </div>
        );
      })}
    </div>
  );
}
