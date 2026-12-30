import {
  APP_CONSTANTS,
  BULK_IMPORT_ERROR_MESSAGES,
} from "../../common/constants";
import {
  badRequest,
  conflict,
  notFoundError,
} from "../../common/errors/http-errors";
import { logger } from "../../config/logger";
import { InventoryService } from "../inventory/inventory.service";
import { ProductRepository } from "../products/products.repository";
import { ProductService } from "../products/products.service";
import {
  BulkImportJobDTO,
  BulkImportRowDTO,
  PaginationDTO,
  toBulkImportJobDTO,
  toBulkImportRowDTO,
} from "./bulk-import.dto";
import { parseImportFile } from "./bulk-import.parser";
import { BulkImportRepository } from "./bulk-import.repository";
import {
  deleteTempImportFile,
  readTempImportFile,
  saveTempImportFile,
} from "./bulk-import.storage";
import {
  BULK_IMPORT_AUDIT_ACTIONS,
  BulkImportRowStatus,
  ColumnMapping,
  OcrProvider,
  RowValidationError,
} from "./bulk-import.types";
import {
  ALLOWED_MIME_TYPES,
  ConfirmImportInput,
  detectFileTypeByExtension,
  HistoryQueryInput,
  isValidImageUrl,
  PreviewQueryInput,
  sanitizeDisplayFileName,
  ValidateImportInput,
  verifyFileSignature,
} from "./bulk-import.validation";

export interface UploadedImportFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const SKU_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MONEY_REGEX = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;

function moneyInCents(value: string): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function normalizePriceString(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).trim().replace(/[₹$,\s]/g, "");
  if (!cleaned) return null;
  if (!MONEY_REGEX.test(cleaned)) return cleaned; // let validation reject it
  return cleaned;
}

function parseBooleanValue(raw: unknown): boolean | undefined {
  if (typeof raw === "boolean") return raw;
  if (typeof raw !== "string") return undefined;
  const lower = raw.trim().toLowerCase();
  if (["true", "1", "yes", "y", "active"].includes(lower)) return true;
  if (["false", "0", "no", "n", "inactive"].includes(lower)) return false;
  return undefined;
}

function parseImageUrls(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  return String(raw)
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export class BulkImportService {
  constructor(
    private readonly repository: BulkImportRepository,
    private readonly productService: ProductService,
    private readonly productRepository: ProductRepository,
    private readonly inventoryService: InventoryService,
    private readonly ocrProvider?: OcrProvider,
  ) {}

  async uploadFile(
    file: UploadedImportFile,
    adminId: string,
    options: { sheetName?: string; recordElement?: string } = {},
  ): Promise<BulkImportJobDTO> {
    if (!file || !file.buffer || file.buffer.byteLength === 0) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.FILE_REQUIRED);
    }

    if (file.size > APP_CONSTANTS.BULK_IMPORT_MAX_FILE_SIZE_BYTES) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.FILE_TOO_LARGE);
    }

    const fileType = detectFileTypeByExtension(file.originalname);
    if (!fileType) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_FILE_TYPE);
    }

    if (
      file.mimetype &&
      !ALLOWED_MIME_TYPES[fileType].includes(file.mimetype.toLowerCase())
    ) {
      // Check magic bytes before hard rejecting octet-stream variations; reject clear mismatches
      if (!verifyFileSignature(file.buffer, fileType)) {
        throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_FILE_SIGNATURE);
      }
    }

    if (!verifyFileSignature(file.buffer, fileType)) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_FILE_SIGNATURE);
    }

    const parsed = await parseImportFile(file.buffer, fileType, {
      sheetName: options.sheetName,
      recordElement: options.recordElement,
      ocrProvider: this.ocrProvider,
    });

    if (parsed.rows.length === 0) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.NO_ROWS_FOUND);
    }

    const storedFilePath = await saveTempImportFile(file.buffer, fileType);
    const expiresAt = new Date(
      Date.now() +
        APP_CONSTANTS.BULK_IMPORT_FILE_RETENTION_HOURS * 60 * 60 * 1000,
    );

    const job = await this.repository.createJob({
      adminId,
      fileName: sanitizeDisplayFileName(file.originalname),
      storedFilePath,
      fileType,
      fileSizeBytes: file.buffer.byteLength,
      selectedSheet: parsed.selectedSheet ?? null,
      availableSheets: parsed.availableSheets ?? null,
      availableColumns: parsed.availableColumns,
      columnMapping: parsed.suggestedMapping,
      status: "PARSED",
      totalRows: parsed.rows.length,
      extractionConfidence: parsed.extractionConfidence ?? null,
      requiresManualReview: Boolean(parsed.requiresManualReview),
      expiresAt,
      rows: parsed.rows,
    });

    await this.repository.createAuditLog({
      entityType: "BulkImportJob",
      entityId: job.id,
      action: BULK_IMPORT_AUDIT_ACTIONS.UPLOADED,
      actorId: adminId,
      newValue: {
        fileName: job.fileName,
        fileType: job.fileType,
        totalRows: job.totalRows,
        requiresManualReview: job.requiresManualReview,
      },
    });

    logger.info(
      {
        event: "bulk_import.uploaded",
        jobId: job.id,
        adminId,
        fileType: job.fileType,
        totalRows: job.totalRows,
      },
      "Bulk import file uploaded and parsed",
    );

    return toBulkImportJobDTO(job);
  }

  async getJob(jobId: string): Promise<BulkImportJobDTO> {
    const job = await this.repository.findJobById(jobId);
    if (!job) throw notFoundError(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_FOUND);
    return toBulkImportJobDTO(job);
  }

  async getPreview(
    jobId: string,
    query: PreviewQueryInput,
  ): Promise<{
    job: BulkImportJobDTO;
    data: BulkImportRowDTO[];
    pagination: PaginationDTO;
  }> {
    const job = await this.repository.findJobById(jobId);
    if (!job) throw notFoundError(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_FOUND);

    const { data, total } = await this.repository.findRowsPaginated(jobId, query);
    return {
      job: toBulkImportJobDTO(job),
      data: data.map(toBulkImportRowDTO),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async validateJob(
    jobId: string,
    input: ValidateImportInput,
    adminId: string,
  ): Promise<BulkImportJobDTO> {
    let job = await this.repository.findJobById(jobId);
    if (!job) throw notFoundError(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_FOUND);

    if (
      job.status === "QUEUED" ||
      job.status === "PROCESSING" ||
      job.status === "COMPLETED" ||
      job.status === "PARTIALLY_COMPLETED"
    ) {
      throw conflict(BULK_IMPORT_ERROR_MESSAGES.JOB_ALREADY_PROCESSING);
    }

    // Re-parse Excel sheet if admin switched worksheets
    if (
      input.selectedSheet &&
      (job.fileType === "XLSX" || job.fileType === "XLS") &&
      input.selectedSheet !== job.selectedSheet &&
      job.storedFilePath
    ) {
      const buffer = await readTempImportFile(job.storedFilePath);
      const reparsed = await parseImportFile(buffer, job.fileType, {
        sheetName: input.selectedSheet,
      });
      job = await this.repository.replaceRowsForSheet(
        job.id,
        input.selectedSheet,
        reparsed.availableColumns,
        reparsed.rows,
        input.columnMapping ?? reparsed.suggestedMapping,
      );
    }

    const mapping: ColumnMapping =
      input.columnMapping ??
      (job.columnMapping && typeof job.columnMapping === "object"
        ? (job.columnMapping as ColumnMapping)
        : {});

    const rows = await this.repository.findAllRowsByJobId(job.id);
    const categories = await this.repository.findAllCategories();
    const categoryById = new Map(categories.map((c) => [c.id, c]));
    const categoryBySlug = new Map(
      categories.map((c) => [c.slug.toLowerCase(), c]),
    );
    const categoryByName = new Map(
      categories.map((c) => [c.name.toLowerCase(), c]),
    );

    const correctionMap = new Map(
      (input.corrections ?? []).map((c) => [c.rowNumber, c]),
    );

    // First pass: map all rows and collect SKUs
    const mappedEntries = rows.map((row) => {
      const raw =
        row.rawData && typeof row.rawData === "object"
          ? (row.rawData as Record<string, unknown>)
          : {};
      const existingMapped =
        row.mappedData && typeof row.mappedData === "object"
          ? (row.mappedData as Record<string, unknown>)
          : null;
      const correction = correctionMap.get(row.rowNumber);

      const mapped: Record<string, unknown> = existingMapped
        ? { ...existingMapped }
        : this.applyMapping(raw, mapping);

      if (correction) {
        Object.assign(mapped, correction.data);
      }

      const sku =
        mapped.sku !== undefined && mapped.sku !== null
          ? String(mapped.sku).trim()
          : "";

      const reviewApproved =
        correction?.reviewApproved ??
        (input.approveAllManualReview ? true : row.reviewApproved);

      return { row, mapped, sku, reviewApproved };
    });

    const uniqueSkus = Array.from(
      new Set(mappedEntries.map((e) => e.sku).filter(Boolean)),
    );
    const existingProducts =
      await this.repository.findExistingProductsBySkus(uniqueSkus);
    const existingSkuSet = new Set(existingProducts.map((p) => p.sku));
    const seenSkusInFile = new Map<string, number>();

    let validRows = 0;
    let invalidRows = 0;
    let duplicateRows = 0;
    let unreviewedCount = 0;

    const updates = mappedEntries.map(({ row, mapped, sku, reviewApproved }) => {
      const errors: RowValidationError[] = [];
      const warnings: string[] = Array.isArray(row.warnings)
        ? (row.warnings as string[]).filter(
            (w) => !w.startsWith("SKU already exists"),
          )
        : [];

      const name = String(mapped.name ?? "").trim();
      if (!name) {
        errors.push({ field: "name", code: "REQUIRED", message: "Product name is required." });
      } else if (name.length > APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH) {
        errors.push({
          field: "name",
          code: "MAX_LENGTH",
          message: `Product name must not exceed ${APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH} characters.`,
        });
      } else {
        mapped.name = name;
      }

      if (!sku) {
        errors.push({ field: "sku", code: "REQUIRED", message: "SKU is required." });
      } else if (
        sku.length > APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH ||
        !SKU_REGEX.test(sku)
      ) {
        errors.push({
          field: "sku",
          code: "INVALID_FORMAT",
          message: "SKU must start with a letter or number and contain only letters, digits, '.', '_', or '-'.",
        });
      } else {
        mapped.sku = sku;
      }

      // Price
      const priceStr = normalizePriceString(mapped.price);
      if (!priceStr) {
        errors.push({ field: "price", code: "REQUIRED", message: "Price is required." });
      } else if (!MONEY_REGEX.test(priceStr)) {
        errors.push({
          field: "price",
          code: "INVALID_PRICE",
          message: "Price must be a valid non-negative decimal (up to 2 decimal places).",
        });
      } else {
        mapped.price = priceStr;
      }

      // Compare-at price
      const compareStr = normalizePriceString(mapped.compareAtPrice);
      if (compareStr !== null) {
        if (!MONEY_REGEX.test(compareStr)) {
          errors.push({
            field: "compareAtPrice",
            code: "INVALID_PRICE",
            message: "Compare-at price must be a valid decimal (up to 2 decimal places).",
          });
        } else if (
          priceStr &&
          MONEY_REGEX.test(priceStr) &&
          moneyInCents(compareStr) < moneyInCents(priceStr)
        ) {
          errors.push({
            field: "compareAtPrice",
            code: "INVALID_COMPARE_PRICE",
            message: "Compare-at price must be greater than or equal to price.",
          });
        } else {
          mapped.compareAtPrice = compareStr;
        }
      } else {
        mapped.compareAtPrice = null;
      }

      // Category resolution
      const rawCatId =
        mapped.categoryId !== undefined &&
        mapped.categoryId !== null &&
        String(mapped.categoryId).trim() !== ""
          ? Number(mapped.categoryId)
          : undefined;
      const rawCatText = String(mapped.category ?? "").trim();

      let matchedCategory =
        rawCatId !== undefined && Number.isInteger(rawCatId)
          ? categoryById.get(rawCatId)
          : undefined;
      if (!matchedCategory && rawCatText) {
        matchedCategory =
          categoryBySlug.get(rawCatText.toLowerCase()) ??
          categoryByName.get(rawCatText.toLowerCase());
      }
      if (!matchedCategory) {
        errors.push({
          field: "category",
          code: "CATEGORY_NOT_FOUND",
          message: rawCatText || rawCatId
            ? `Category '${rawCatText || rawCatId}' does not exist.`
            : "Category is required.",
        });
      } else if (!matchedCategory.isActive) {
        errors.push({
          field: "category",
          code: "CATEGORY_INACTIVE",
          message: `Category '${matchedCategory.name}' is inactive.`,
        });
      } else {
        mapped.categoryId = matchedCategory.id;
        mapped.category = matchedCategory.name;
      }

      // Stock quantity (optional)
      if (
        mapped.stockQuantity !== undefined &&
        mapped.stockQuantity !== null &&
        String(mapped.stockQuantity).trim() !== ""
      ) {
        const qty = Number(mapped.stockQuantity);
        if (!Number.isInteger(qty) || qty < 0) {
          errors.push({
            field: "stockQuantity",
            code: "INVALID_NUMBER",
            message: "Stock quantity must be a non-negative integer.",
          });
        } else {
          mapped.stockQuantity = qty;
        }
      } else {
        delete mapped.stockQuantity;
      }

      // Low stock threshold (optional)
      if (
        mapped.lowStockThreshold !== undefined &&
        mapped.lowStockThreshold !== null &&
        String(mapped.lowStockThreshold).trim() !== ""
      ) {
        const threshold = Number(mapped.lowStockThreshold);
        if (!Number.isInteger(threshold) || threshold < 0) {
          errors.push({
            field: "lowStockThreshold",
            code: "INVALID_NUMBER",
            message: "Low stock threshold must be a non-negative integer.",
          });
        } else {
          mapped.lowStockThreshold = threshold;
        }
      } else {
        delete mapped.lowStockThreshold;
      }

      // Status
      if (
        mapped.status !== undefined &&
        mapped.status !== null &&
        String(mapped.status).trim() !== ""
      ) {
        const statusUpper = String(mapped.status).trim().toUpperCase();
        if (["DRAFT", "ACTIVE", "ARCHIVED"].includes(statusUpper)) {
          mapped.status = statusUpper;
        } else if (["TRUE", "1", "YES", "ENABLED"].includes(statusUpper)) {
          mapped.status = "ACTIVE";
        } else if (["FALSE", "0", "NO", "DISABLED"].includes(statusUpper)) {
          mapped.status = "DRAFT";
        } else {
          errors.push({
            field: "status",
            code: "INVALID_ENUM",
            message: "Status must be DRAFT, ACTIVE, or ARCHIVED.",
          });
        }
      } else {
        mapped.status = "DRAFT";
      }

      // Featured flag
      if (mapped.isFeatured !== undefined && mapped.isFeatured !== null && String(mapped.isFeatured).trim() !== "") {
        const parsedBool = parseBooleanValue(mapped.isFeatured);
        if (parsedBool === undefined) {
          errors.push({
            field: "isFeatured",
            code: "INVALID_BOOLEAN",
            message: "isFeatured must be true or false.",
          });
        } else {
          mapped.isFeatured = parsedBool;
        }
      } else {
        mapped.isFeatured = false;
      }

      // Image URLs
      const urls = parseImageUrls(mapped.imageUrls);
      const invalidUrls = urls.filter((u) => !isValidImageUrl(u));
      if (invalidUrls.length > 0) {
        errors.push({
          field: "imageUrls",
          code: "INVALID_URL",
          message: `Invalid image URL(s): ${invalidUrls.slice(0, 2).join(", ")}`,
        });
      } else {
        mapped.imageUrls = urls;
      }

      // Duplicate detection (in-file + DB)
      let isDuplicateInFile = false;
      let isDuplicateInDb = false;
      if (sku) {
        const firstSeen = seenSkusInFile.get(sku);
        if (firstSeen !== undefined) {
          isDuplicateInFile = true;
          errors.push({
            field: "sku",
            code: "DUPLICATE_IN_FILE",
            message: `Duplicate SKU in file (already seen on row ${firstSeen}).`,
          });
        } else {
          seenSkusInFile.set(sku, row.rowNumber);
        }

        if (!isDuplicateInFile && existingSkuSet.has(sku)) {
          isDuplicateInDb = true;
          if (input.duplicatePolicy === "REJECT") {
            errors.push({
              field: "sku",
              code: "DUPLICATE_SKU",
              message: `SKU '${sku}' already exists in catalog.`,
            });
          } else {
            warnings.push(
              input.duplicatePolicy === "UPDATE"
                ? "SKU already exists in catalog and will be updated."
                : "SKU already exists in catalog and will be skipped.",
            );
          }
        }
      }

      if (row.needsReview && !reviewApproved) {
        unreviewedCount++;
      }

      let status: BulkImportRowStatus;
      if (errors.length > 0) {
        status = "INVALID";
        invalidRows++;
      } else if (isDuplicateInDb) {
        status = "DUPLICATE";
        duplicateRows++;
      } else {
        status = "VALID";
        validRows++;
      }

      return {
        id: row.id,
        mappedData: mapped,
        sku: sku || null,
        status,
        validationErrors: errors,
        warnings,
        reviewApproved,
        errorMessage: errors.length > 0 ? errors[0].message : null,
      };
    });

    await this.repository.updateRowsBulk(updates);

    const updatedJob = await this.repository.updateJob(job.id, {
      status: "VALIDATED",
      columnMapping: mapping,
      duplicatePolicy: input.duplicatePolicy,
      updateInventoryOnDuplicate: input.updateInventoryOnDuplicate,
      validRows,
      invalidRows,
      duplicateRows,
      requiresManualReview: unreviewedCount > 0,
    });

    await this.repository.createAuditLog({
      entityType: "BulkImportJob",
      entityId: job.id,
      action: BULK_IMPORT_AUDIT_ACTIONS.VALIDATED,
      actorId: adminId,
      newValue: {
        totalRows: updatedJob.totalRows,
        validRows,
        invalidRows,
        duplicateRows,
        duplicatePolicy: input.duplicatePolicy,
      },
    });

    return toBulkImportJobDTO(updatedJob);
  }

  async confirmImport(
    jobId: string,
    input: ConfirmImportInput,
    adminId: string,
    options: { runInline?: boolean } = {},
  ): Promise<BulkImportJobDTO> {
    if (input.idempotencyKey) {
      const existingByKey = await this.repository.findJobByIdempotencyKey(
        input.idempotencyKey,
      );
      if (existingByKey) {
        if (existingByKey.id === jobId) {
          return toBulkImportJobDTO(existingByKey);
        }
        throw conflict(BULK_IMPORT_ERROR_MESSAGES.IDEMPOTENCY_CONFLICT);
      }
    }

    const job = await this.repository.findJobById(jobId);
    if (!job) throw notFoundError(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_FOUND);

    // Idempotent return if already queued/processing/completed
    if (
      job.status === "QUEUED" ||
      job.status === "PROCESSING" ||
      job.status === "COMPLETED" ||
      job.status === "PARTIALLY_COMPLETED"
    ) {
      return toBulkImportJobDTO(job);
    }

    if (job.status !== "VALIDATED") {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_READY_FOR_CONFIRM);
    }

    // Safety guard: never auto-import unverified PDF extraction
    if (job.requiresManualReview && !input.skipUnreviewedRows) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.MANUAL_REVIEW_REQUIRED);
    }

    const duplicatePolicy = input.duplicatePolicy ?? job.duplicatePolicy;
    const updateInventoryOnDuplicate =
      input.updateInventoryOnDuplicate ?? job.updateInventoryOnDuplicate;

    const claimed = await this.repository.claimJobForProcessing(job.id, {
      duplicatePolicy,
      updateInventoryOnDuplicate,
      idempotencyKey: input.idempotencyKey,
    });

    if (!claimed) {
      const current = await this.repository.findJobById(job.id);
      if (!current) throw notFoundError(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_FOUND);
      return toBulkImportJobDTO(current);
    }

    await this.repository.createAuditLog({
      entityType: "BulkImportJob",
      entityId: job.id,
      action: BULK_IMPORT_AUDIT_ACTIONS.CONFIRMED,
      actorId: adminId,
      newValue: {
        duplicatePolicy,
        updateInventoryOnDuplicate,
        skipUnreviewedRows: Boolean(input.skipUnreviewedRows),
      },
    });

    if (options.runInline) {
      await this.processJob(job.id, adminId, Boolean(input.skipUnreviewedRows));
    } else {
      setImmediate(() => {
        void this.processJob(
          job.id,
          adminId,
          Boolean(input.skipUnreviewedRows),
        ).catch((error) => {
          logger.error(
            { event: "bulk_import.worker.error", jobId: job.id, err: error },
            "Bulk import background worker failed",
          );
        });
      });
    }

    const refreshed = await this.repository.findJobById(job.id);
    return toBulkImportJobDTO(refreshed ?? job);
  }

  async processJob(
    jobId: string,
    adminId: string,
    skipUnreviewedRows = false,
  ): Promise<BulkImportJobDTO> {
    const job = await this.repository.findJobById(jobId);
    if (!job) throw notFoundError(BULK_IMPORT_ERROR_MESSAGES.JOB_NOT_FOUND);

    await this.repository.updateJob(jobId, {
      status: "PROCESSING",
      startedAt: new Date(),
    });

    let successfulRows = 0;
    let failedRows = 0;
    let skippedRows = 0;

    try {
      const rows = await this.repository.findAllRowsByJobId(jobId);
      const batchSize = APP_CONSTANTS.BULK_IMPORT_BATCH_SIZE;

      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        for (const row of batch) {
          if (row.needsReview && !row.reviewApproved && skipUnreviewedRows) {
            await this.repository.updateRowResult(row.id, {
              status: "SKIPPED",
              errorMessage: "Skipped because manual review was not completed.",
            });
            skippedRows++;
            continue;
          }

          if (row.status === "INVALID") {
            skippedRows++;
            continue;
          }

          const mapped = (row.mappedData ?? {}) as Record<string, unknown>;
          const sku = String(mapped.sku ?? "").trim();

          try {
            if (row.status === "DUPLICATE") {
              if (job.duplicatePolicy === "SKIP") {
                await this.repository.updateRowResult(row.id, {
                  status: "SKIPPED",
                  errorMessage: "Skipped duplicate SKU.",
                });
                skippedRows++;
                continue;
              }
              if (job.duplicatePolicy === "REJECT") {
                await this.repository.updateRowResult(row.id, {
                  status: "FAILED",
                  errorMessage: "Rejected duplicate SKU.",
                });
                failedRows++;
                continue;
              }

              // UPDATE existing product (explicit admin choice only)
              const existing = await this.productRepository.findBySku(sku);
              if (!existing) {
                throw new Error(`Product with SKU '${sku}' not found.`);
              }

              const updated = await this.productService.update(
                existing.id,
                {
                  name: mapped.name as string | undefined,
                  description:
                    mapped.description !== undefined
                      ? (mapped.description as string | null)
                      : undefined,
                  shortDescription:
                    mapped.shortDescription !== undefined
                      ? (mapped.shortDescription as string | null)
                      : undefined,
                  brand:
                    mapped.brand !== undefined
                      ? (mapped.brand as string | null)
                      : undefined,
                  price: mapped.price as string | undefined,
                  compareAtPrice:
                    mapped.compareAtPrice !== undefined
                      ? (mapped.compareAtPrice as string | null)
                      : undefined,
                  categoryId: mapped.categoryId as number | undefined,
                  status: mapped.status as
                    | "DRAFT"
                    | "ACTIVE"
                    | "ARCHIVED"
                    | undefined,
                  isFeatured: mapped.isFeatured as boolean | undefined,
                },
                adminId,
              );

              // Only touch inventory on duplicate update if explicitly opted in
              if (
                job.updateInventoryOnDuplicate &&
                typeof mapped.stockQuantity === "number" &&
                mapped.stockQuantity > 0
              ) {
                await this.inventoryService.addStock(
                  updated.id,
                  {
                    quantity: mapped.stockQuantity,
                    reason: `Bulk import update (job ${job.id})`,
                    lowStockThreshold:
                      typeof mapped.lowStockThreshold === "number"
                        ? mapped.lowStockThreshold
                        : undefined,
                  },
                  adminId,
                );
              }

              const urls = Array.isArray(mapped.imageUrls)
                ? (mapped.imageUrls as string[])
                : [];
              if (urls.length > 0) {
                await this.repository.createExternalProductImages(
                  updated.id,
                  urls,
                );
              }

              await this.repository.updateRowResult(row.id, {
                status: "UPDATED",
                productId: updated.id,
                errorMessage: null,
              });

              await this.repository.createAuditLog({
                entityType: "Product",
                entityId: updated.id,
                action: BULK_IMPORT_AUDIT_ACTIONS.PRODUCT_UPDATED,
                actorId: adminId,
                oldValue: {
                  sku: existing.sku,
                  name: existing.name,
                  price: existing.price.toFixed(2),
                },
                newValue: {
                  jobId: job.id,
                  sku: updated.sku,
                  name: updated.name,
                  price: updated.price,
                },
              });

              successfulRows++;
              continue;
            }

            // CREATE new product reusing ProductService
            const created = await this.productService.create(
              {
                name: String(mapped.name),
                slug: mapped.slug ? String(mapped.slug) : undefined,
                sku,
                description:
                  mapped.description !== undefined
                    ? (mapped.description as string | null)
                    : null,
                shortDescription:
                  mapped.shortDescription !== undefined
                    ? (mapped.shortDescription as string | null)
                    : null,
                brand:
                  mapped.brand !== undefined
                    ? (mapped.brand as string | null)
                    : null,
                price: String(mapped.price),
                compareAtPrice:
                  mapped.compareAtPrice !== undefined
                    ? (mapped.compareAtPrice as string | null)
                    : null,
                categoryId: Number(mapped.categoryId),
                status:
                  (mapped.status as "DRAFT" | "ACTIVE" | "ARCHIVED") ?? "DRAFT",
                isFeatured: Boolean(mapped.isFeatured),
              },
              adminId,
            );

            // Reuse InventoryService for initial stock
            if (
              typeof mapped.stockQuantity === "number" &&
              mapped.stockQuantity > 0
            ) {
              await this.inventoryService.addStock(
                created.id,
                {
                  quantity: mapped.stockQuantity,
                  reason: `Initial stock via bulk import (job ${job.id})`,
                  lowStockThreshold:
                    typeof mapped.lowStockThreshold === "number"
                      ? mapped.lowStockThreshold
                      : undefined,
                },
                adminId,
              );
            }

            // Attach valid image URL references
            const urls = Array.isArray(mapped.imageUrls)
              ? (mapped.imageUrls as string[])
              : [];
            if (urls.length > 0) {
              await this.repository.createExternalProductImages(created.id, urls);
            }

            await this.repository.updateRowResult(row.id, {
              status: "IMPORTED",
              productId: created.id,
              errorMessage: null,
            });
            successfulRows++;
          } catch (rowError) {
            failedRows++;
            await this.repository.updateRowResult(row.id, {
              status: "FAILED",
              errorMessage:
                rowError instanceof Error
                  ? rowError.message.slice(0, 1000)
                  : "Failed to import product row.",
            });
          }
        }
      }

      const finalStatus =
        failedRows === 0 && skippedRows === 0
          ? "COMPLETED"
          : successfulRows > 0
            ? "PARTIALLY_COMPLETED"
            : failedRows > 0
              ? "FAILED"
              : "COMPLETED";

      // Safely clean up temp file after import completes
      await deleteTempImportFile(job.storedFilePath);

      const finalJob = await this.repository.updateJob(jobId, {
        status: finalStatus,
        successfulRows,
        failedRows,
        skippedRows,
        storedFilePath: null,
        completedAt: new Date(),
      });

      const auditAction =
        finalStatus === "COMPLETED"
          ? BULK_IMPORT_AUDIT_ACTIONS.COMPLETED
          : finalStatus === "PARTIALLY_COMPLETED"
            ? BULK_IMPORT_AUDIT_ACTIONS.PARTIALLY_COMPLETED
            : BULK_IMPORT_AUDIT_ACTIONS.FAILED;

      await this.repository.createAuditLog({
        entityType: "BulkImportJob",
        entityId: jobId,
        action: auditAction,
        actorId: adminId,
        newValue: { successfulRows, failedRows, skippedRows, status: finalStatus },
      });

      return toBulkImportJobDTO(finalJob);
    } catch (error) {
      await deleteTempImportFile(job.storedFilePath);
      const failedJob = await this.repository.updateJob(jobId, {
        status: "FAILED",
        successfulRows,
        failedRows,
        skippedRows,
        storedFilePath: null,
        errorMessage:
          error instanceof Error ? error.message.slice(0, 1000) : "Import failed.",
        completedAt: new Date(),
      });
      await this.repository.createAuditLog({
        entityType: "BulkImportJob",
        entityId: jobId,
        action: BULK_IMPORT_AUDIT_ACTIONS.FAILED,
        actorId: adminId,
        newValue: { errorMessage: failedJob.errorMessage },
      });
      return toBulkImportJobDTO(failedJob);
    }
  }

  async getResults(
    jobId: string,
    query: PreviewQueryInput,
  ): Promise<{
    job: BulkImportJobDTO;
    data: BulkImportRowDTO[];
    pagination: PaginationDTO;
  }> {
    return this.getPreview(jobId, query);
  }

  async getHistory(query: HistoryQueryInput): Promise<{
    data: BulkImportJobDTO[];
    pagination: PaginationDTO;
  }> {
    const { data, total } = await this.repository.findHistory(query);
    return {
      data: data.map(toBulkImportJobDTO),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  private applyMapping(
    raw: Record<string, unknown>,
    mapping: ColumnMapping,
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [targetField, sourceColumn] of Object.entries(mapping)) {
      if (!sourceColumn) continue;
      if (sourceColumn in raw) {
        result[targetField] = raw[sourceColumn];
      }
    }
    return result;
  }
}
