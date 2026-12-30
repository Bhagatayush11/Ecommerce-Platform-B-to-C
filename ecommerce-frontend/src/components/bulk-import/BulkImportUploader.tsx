import { UploadCloud, FileCheck2, X } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { BULK_IMPORT_MAX_FILE_SIZE_MB } from "../../constants/bulk-import.constants";
import { importFileSchema } from "../../schemas/bulk-import.schema";
import { Button } from "../common/Button";

interface BulkImportUploaderProps {
  onUpload: (file: File, options?: { recordElement?: string }) => void;
  uploading: boolean;
  progress: number;
  error?: string | null;
}

export function BulkImportUploader({
  error,
  onUpload,
  progress,
  uploading,
}: BulkImportUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [recordElement, setRecordElement] = useState("");

  function handleCandidate(file: File | undefined) {
    setValidationError(null);
    if (!file) return;
    const parsed = importFileSchema.safeParse(file);
    if (!parsed.success) {
      setSelectedFile(null);
      setValidationError(parsed.error.issues[0]?.message ?? "Invalid file.");
      return;
    }
    setSelectedFile(parsed.data);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    handleCandidate(event.dataTransfer.files?.[0]);
  }

  const isXml = selectedFile?.name.toLowerCase().endsWith(".xml");
  const activeError = validationError ?? error;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragging
            ? "border-emerald-600 bg-emerald-50"
            : "border-slate-300 bg-slate-50/60 hover:border-emerald-400"
        }`}
        onDragLeave={() => setDragging(false)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDrop={handleDrop}
      >
        <input
          accept=".xlsx,.xls,.xml,.pdf"
          className="hidden"
          onChange={(e) => handleCandidate(e.target.files?.[0])}
          ref={inputRef}
          type="file"
        />

        {selectedFile ? (
          <div className="flex flex-col items-center gap-2">
            <FileCheck2
              aria-hidden="true"
              className="size-10 text-emerald-700"
            />
            <p className="text-sm font-semibold text-slate-900">
              {selectedFile.name}
            </p>
            <p className="text-xs text-slate-500">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </p>
            <button
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-rose-700"
              disabled={uploading}
              onClick={() => {
                setSelectedFile(null);
                setValidationError(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              type="button"
            >
              <X aria-hidden="true" className="size-3.5" />
              Remove file
            </button>
          </div>
        ) : (
          <>
            <UploadCloud
              aria-hidden="true"
              className="size-10 text-emerald-700"
            />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Drag and drop your product catalog file here
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports .xlsx, .xls, .xml, and .pdf up to{" "}
              {BULK_IMPORT_MAX_FILE_SIZE_MB} MB
            </p>
            <Button
              className="mt-4"
              onClick={() => inputRef.current?.click()}
              size="sm"
              variant="secondary"
            >
              Browse files
            </Button>
          </>
        )}
      </div>

      {isXml && (
        <div className="max-w-xs">
          <label
            className="block text-xs font-semibold text-slate-700"
            htmlFor="xml-record-element"
          >
            XML product element name (optional)
          </label>
          <input
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            id="xml-record-element"
            onChange={(e) => setRecordElement(e.target.value)}
            placeholder="e.g. product, item, record"
            type="text"
            value={recordElement}
          />
        </div>
      )}

      {uploading && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-slate-600">
            <span>Uploading and parsing file…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-700 transition-all"
              style={{ width: `${Math.max(5, progress)}%` }}
            />
          </div>
        </div>
      )}

      {activeError && (
        <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
          {activeError}
        </p>
      )}

      <div className="flex justify-end">
        <Button
          disabled={!selectedFile || uploading}
          loading={uploading}
          onClick={() => {
            if (!selectedFile) return;
            onUpload(
              selectedFile,
              recordElement.trim()
                ? { recordElement: recordElement.trim() }
                : undefined,
            );
          }}
        >
          Upload & parse file
        </Button>
      </div>
    </div>
  );
}
