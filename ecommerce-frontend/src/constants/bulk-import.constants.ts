import type { SupportedImportField } from "../types/bulk-import";

export const BULK_IMPORT_MAX_FILE_SIZE_MB = 10;
export const BULK_IMPORT_MAX_FILE_SIZE_BYTES =
  BULK_IMPORT_MAX_FILE_SIZE_MB * 1024 * 1024;

export const BULK_IMPORT_FORMATS = [
  {
    type: "XLSX" as const,
    label: "Excel (.xlsx)",
    accept: ".xlsx",
    description: "Modern Excel workbooks with sheet selection and column mapping.",
  },
  {
    type: "XLS" as const,
    label: "Legacy Excel (.xls)",
    accept: ".xls",
    description: "Legacy binary Excel spreadsheets.",
  },
  {
    type: "XML" as const,
    label: "XML (.xml)",
    accept: ".xml",
    description: "Structured product XML feeds with XXE protection.",
  },
  {
    type: "PDF" as const,
    label: "PDF (.pdf)",
    accept: ".pdf",
    description: "Selectable-text catalogs and tables. Uncertain rows require manual review.",
  },
] as const;

export const BULK_IMPORT_FIELD_META: {
  field: SupportedImportField;
  label: string;
  required: boolean;
  hint: string;
}[] = [
  { field: "name", label: "Product name", required: true, hint: "Max 200 chars" },
  { field: "sku", label: "SKU", required: true, hint: "Unique product code" },
  { field: "price", label: "Price", required: true, hint: "Decimal (e.g. 499.00)" },
  { field: "category", label: "Category (name/slug)", required: true, hint: "Existing active category" },
  { field: "categoryId", label: "Category ID", required: false, hint: "Optional integer ID" },
  { field: "compareAtPrice", label: "Compare-at price", required: false, hint: "Must be ≥ price" },
  { field: "brand", label: "Brand", required: false, hint: "Optional brand name" },
  { field: "shortDescription", label: "Short description", required: false, hint: "Max 500 chars" },
  { field: "description", label: "Description", required: false, hint: "Full product description" },
  { field: "stockQuantity", label: "Stock quantity", required: false, hint: "Handled via Inventory" },
  { field: "lowStockThreshold", label: "Low stock threshold", required: false, hint: "Default 10" },
  { field: "imageUrls", label: "Image URLs", required: false, hint: "Comma or newline separated" },
  { field: "status", label: "Status", required: false, hint: "DRAFT, ACTIVE, ARCHIVED" },
  { field: "isFeatured", label: "Featured", required: false, hint: "true / false" },
  { field: "slug", label: "Slug", required: false, hint: "Auto-generated if omitted" },
];

export const DUPLICATE_POLICIES = [
  {
    value: "SKIP" as const,
    label: "Skip existing SKU",
    description: "Safest default. Existing products are left untouched.",
  },
  {
    value: "UPDATE" as const,
    label: "Update existing product",
    description: "Explicitly updates matching products. Inventory is unchanged unless opted in.",
  },
  {
    value: "REJECT" as const,
    label: "Reject duplicates",
    description: "Marks duplicate SKUs as validation errors.",
  },
] as const;

export const IMPORT_STATUS_BADGE_CLASSES: Record<string, string> = {
  UPLOADED: "bg-slate-100 text-slate-700",
  PARSED: "bg-sky-100 text-sky-800",
  VALIDATED: "bg-indigo-100 text-indigo-800",
  QUEUED: "bg-amber-100 text-amber-800",
  PROCESSING: "bg-amber-100 text-amber-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  PARTIALLY_COMPLETED: "bg-amber-100 text-amber-800",
  FAILED: "bg-rose-100 text-rose-800",
  PENDING: "bg-slate-100 text-slate-700",
  VALID: "bg-emerald-100 text-emerald-800",
  INVALID: "bg-rose-100 text-rose-800",
  DUPLICATE: "bg-amber-100 text-amber-800",
  IMPORTED: "bg-emerald-100 text-emerald-800",
  UPDATED: "bg-teal-100 text-teal-800",
  SKIPPED: "bg-slate-100 text-slate-600",
};
