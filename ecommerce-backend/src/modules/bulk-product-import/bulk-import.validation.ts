import path from "path";
import { z } from "zod";
import { APP_CONSTANTS, VALIDATION_LIMITS } from "../../common/constants";
import type { BulkImportFileType, ColumnMapping } from "./bulk-import.types";
import { SUPPORTED_IMPORT_FIELDS } from "./bulk-import.types";

export const ALLOWED_EXTENSIONS: Record<string, BulkImportFileType> = {
  ".xlsx": "XLSX",
  ".xls": "XLS",
  ".xml": "XML",
  ".pdf": "PDF",
};

export const ALLOWED_MIME_TYPES: Record<BulkImportFileType, string[]> = {
  XLSX: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
    "application/zip",
  ],
  XLS: [
    "application/vnd.ms-excel",
    "application/octet-stream",
    "application/x-cfb",
  ],
  XML: ["application/xml", "text/xml", "application/octet-stream", "text/plain"],
  PDF: ["application/pdf", "application/octet-stream"],
};

export function detectFileTypeByExtension(
  fileName: string,
): BulkImportFileType | null {
  const ext = path.extname(fileName).toLowerCase();
  return ALLOWED_EXTENSIONS[ext] ?? null;
}

/**
 * Verifies actual file magic bytes against the declared import format.
 * Prevents extension/MIME spoofing.
 */
export function verifyFileSignature(
  buffer: Buffer,
  expectedType: BulkImportFileType,
): boolean {
  if (buffer.byteLength < 4) return false;

  switch (expectedType) {
    case "XLSX":
      // ZIP header: PK\x03\x04
      return (
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04
      );
    case "XLS":
      // OLE2 Compound File Binary header: D0 CF 11 E0 A1 B1 1A E1
      return (
        buffer.byteLength >= 8 &&
        buffer[0] === 0xd0 &&
        buffer[1] === 0xcf &&
        buffer[2] === 0x11 &&
        buffer[3] === 0xe0 &&
        buffer[4] === 0xa1 &&
        buffer[5] === 0xb1 &&
        buffer[6] === 0x1a &&
        buffer[7] === 0xe1
      );
    case "PDF":
      // "%PDF-"
      return (
        buffer.byteLength >= 5 &&
        buffer[0] === 0x25 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x44 &&
        buffer[3] === 0x46 &&
        buffer[4] === 0x2d
      );
    case "XML": {
      // Strip optional UTF-8 BOM and leading whitespace, must start with '<'
      const sample = buffer.subarray(0, 512).toString("utf8").replace(/^\uFEFF/, "").trimStart();
      return sample.startsWith("<") && !sample.toLowerCase().startsWith("<!doctype html");
    }
    default:
      return false;
  }
}

export function sanitizeDisplayFileName(originalName: string): string {
  const base = path.basename(originalName || "import");
  return base.replace(/[^\w.\- ]+/g, "_").slice(0, 255) || "import";
}

export function isValidImageUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function suggestColumnMapping(columns: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const aliases: Record<keyof ColumnMapping, string[]> = {
    name: ["name", "productname", "product_name", "title", "itemname", "item"],
    slug: ["slug", "productslug", "handle", "urlkey"],
    sku: ["sku", "productsku", "code", "itemcode", "partnumber"],
    description: ["description", "desc", "details", "longdescription", "body"],
    shortDescription: [
      "shortdescription",
      "short_description",
      "summary",
      "subtitle",
    ],
    brand: ["brand", "manufacturer", "vendor", "maker"],
    price: ["price", "saleprice", "unitprice", "mrp", "cost", "amount"],
    compareAtPrice: [
      "compareatprice",
      "compare_at_price",
      "originalprice",
      "listprice",
      "compareprice",
      "msrp",
    ],
    category: [
      "category",
      "categoryname",
      "categoryslug",
      "productcategory",
      "group",
    ],
    categoryId: ["categoryid", "category_id", "catid"],
    status: ["status", "productstatus", "state", "active", "isactive"],
    isFeatured: ["isfeatured", "featured", "is_featured"],
    stockQuantity: [
      "stock",
      "stockquantity",
      "stock_quantity",
      "quantity",
      "qty",
      "inventory",
      "onhand",
    ],
    lowStockThreshold: [
      "lowstockthreshold",
      "low_stock_threshold",
      "reorderlevel",
      "minstock",
    ],
    imageUrls: [
      "image",
      "images",
      "imageurl",
      "imageurls",
      "image_url",
      "image_urls",
      "photo",
      "picture",
    ],
  };

  for (const col of columns) {
    const normalized = col.toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const [field, candidates] of Object.entries(aliases) as [
      keyof ColumnMapping,
      string[],
    ][]) {
      if (mapping[field]) continue;
      if (
        candidates.some(
          (candidate) =>
            normalized === candidate.replace(/[^a-z0-9]/g, ""),
        )
      ) {
        mapping[field] = col;
      }
    }
  }
  return mapping;
}

export const jobIdParamsSchema = z
  .object({
    jobId: z.string().trim().min(1).max(VALIDATION_LIMITS.ID_MAX_LENGTH),
  })
  .strict();

export const uploadOptionsSchema = z
  .object({
    sheetName: z.string().trim().min(1).max(150).optional(),
    recordElement: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const columnMappingSchema = z
  .object(
    Object.fromEntries(
      SUPPORTED_IMPORT_FIELDS.map((field) => [
        field,
        z.string().trim().min(1).max(150).optional(),
      ]),
    ) as Record<(typeof SUPPORTED_IMPORT_FIELDS)[number], z.ZodOptional<z.ZodString>>,
  )
  .strict();

export const rowCorrectionSchema = z
  .object({
    rowNumber: z.number().int().positive(),
    data: z.record(z.string(), z.unknown()),
    reviewApproved: z.boolean().optional(),
  })
  .strict();

export const validateImportSchema = z
  .object({
    columnMapping: columnMappingSchema.optional(),
    selectedSheet: z.string().trim().min(1).max(150).optional(),
    duplicatePolicy: z.enum(["SKIP", "UPDATE", "REJECT"]).default("SKIP"),
    updateInventoryOnDuplicate: z.boolean().default(false),
    corrections: z.array(rowCorrectionSchema).max(500).optional(),
    approveAllManualReview: z.boolean().optional(),
  })
  .strict();

export const confirmImportSchema = z
  .object({
    duplicatePolicy: z.enum(["SKIP", "UPDATE", "REJECT"]).optional(),
    updateInventoryOnDuplicate: z.boolean().optional(),
    idempotencyKey: z.string().trim().min(1).max(100).optional(),
    skipUnreviewedRows: z.boolean().optional(),
  })
  .strict();

export const previewQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .positive()
      .default(APP_CONSTANTS.BULK_IMPORT_DEFAULT_PAGE),
    limit: z.coerce
      .number()
      .int()
      .positive()
      .max(APP_CONSTANTS.BULK_IMPORT_MAX_LIMIT)
      .default(APP_CONSTANTS.BULK_IMPORT_DEFAULT_LIMIT),
    status: z
      .enum([
        "PENDING",
        "VALID",
        "INVALID",
        "DUPLICATE",
        "IMPORTED",
        "UPDATED",
        "SKIPPED",
        "FAILED",
      ])
      .optional(),
    needsReview: z
      .union([z.boolean(), z.enum(["true", "false"])])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === true || v === "true",
      ),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const historyQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .positive()
      .default(APP_CONSTANTS.BULK_IMPORT_DEFAULT_PAGE),
    limit: z.coerce
      .number()
      .int()
      .positive()
      .max(APP_CONSTANTS.BULK_IMPORT_MAX_LIMIT)
      .default(APP_CONSTANTS.BULK_IMPORT_DEFAULT_LIMIT),
    status: z
      .enum([
        "UPLOADED",
        "PARSED",
        "VALIDATED",
        "QUEUED",
        "PROCESSING",
        "COMPLETED",
        "PARTIALLY_COMPLETED",
        "FAILED",
      ])
      .optional(),
    fileType: z.enum(["XLSX", "XLS", "XML", "PDF"]).optional(),
  })
  .strict();

export type ValidateImportInput = z.infer<typeof validateImportSchema>;
export type ConfirmImportInput = z.infer<typeof confirmImportSchema>;
export type PreviewQueryInput = z.infer<typeof previewQuerySchema>;
export type HistoryQueryInput = z.infer<typeof historyQuerySchema>;
