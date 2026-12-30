process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-secret-key-for-unit-tests-minimum-32-chars";

import * as XLSX from "xlsx";
import { describe, expect, it, vi } from "vitest";
import { parseExcelBuffer } from "../src/modules/bulk-product-import/parsers/excel.parser";
import { parseXmlBuffer } from "../src/modules/bulk-product-import/parsers/xml.parser";
import { parsePdfBuffer } from "../src/modules/bulk-product-import/parsers/pdf.parser";
import {
  detectFileTypeByExtension,
  isValidImageUrl,
  sanitizeDisplayFileName,
  verifyFileSignature,
} from "../src/modules/bulk-product-import/bulk-import.validation";
import { BulkImportService } from "../src/modules/bulk-product-import/bulk-import.service";
import type { OcrProvider } from "../src/modules/bulk-product-import/bulk-import.types";

// Mock pdf-parse v2 PDFParse class so unit tests don't depend on binary PDF fixture parsing
vi.mock("pdf-parse", () => {
  class MockPDFParse {
    private content: string;
    constructor(opts: { data: Uint8Array }) {
      this.content = Buffer.from(opts.data).toString("utf8");
    }
    async getText() {
      if (this.content.includes("SCANNED")) {
        return { text: "   ", total: 1 };
      }
      if (this.content.includes("CORRUPT")) {
        throw new Error("Bad PDF");
      }
      return {
        text: "name | sku | price | category | stock\nCotton Shirt | CS-001 | 999.00 | Apparel | 25\nSilk Scarf | SS-002 | 499.50 | Apparel | 10",
        total: 1,
      };
    }
    async destroy() {
      return undefined;
    }
  }
  return { PDFParse: MockPDFParse };
});

function buildXlsxBuffer(
  sheets: Record<string, Record<string, unknown>[]>,
): Buffer {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

describe("Bulk Import File Validation & Security", () => {
  it("detects supported extensions and rejects unsupported ones", () => {
    expect(detectFileTypeByExtension("catalog.xlsx")).toBe("XLSX");
    expect(detectFileTypeByExtension("legacy.xls")).toBe("XLS");
    expect(detectFileTypeByExtension("feed.xml")).toBe("XML");
    expect(detectFileTypeByExtension("sheet.pdf")).toBe("PDF");
    expect(detectFileTypeByExtension("script.exe")).toBeNull();
    expect(detectFileTypeByExtension("malware.js")).toBeNull();
  });

  it("verifies magic bytes for XLSX, PDF, and XML", () => {
    const xlsxBuf = buildXlsxBuffer({ Sheet1: [{ name: "A", sku: "A1" }] });
    expect(verifyFileSignature(xlsxBuf, "XLSX")).toBe(true);
    expect(verifyFileSignature(Buffer.from("not-an-xlsx"), "XLSX")).toBe(false);

    expect(verifyFileSignature(Buffer.from("%PDF-1.7\n"), "PDF")).toBe(true);
    expect(verifyFileSignature(Buffer.from("fake pdf"), "PDF")).toBe(false);

    expect(
      verifyFileSignature(Buffer.from('<?xml version="1.0"?><products/>'), "XML"),
    ).toBe(true);
    expect(verifyFileSignature(Buffer.from("<!doctype html>"), "XML")).toBe(
      false,
    );
  });

  it("sanitizes path traversal filenames", () => {
    expect(sanitizeDisplayFileName("../../etc/passwd.xlsx")).toBe(
      "passwd.xlsx",
    );
    expect(sanitizeDisplayFileName("my<bad>file.xml")).toBe("my_bad_file.xml");
  });

  it("validates image URLs safely", () => {
    expect(isValidImageUrl("https://cdn.example.com/a.jpg")).toBe(true);
    expect(isValidImageUrl("http://example.com/a.png")).toBe(true);
    expect(isValidImageUrl("javascript:alert(1)")).toBe(false);
    expect(isValidImageUrl("not-a-url")).toBe(false);
  });
});

describe("Excel Parser", () => {
  it("parses valid XLSX workbook and supports sheet selection", () => {
    const buffer = buildXlsxBuffer({
      Electronics: [
        { Name: "Phone", SKU: "PH-1", Price: "19999.00", Category: "Tech" },
      ],
      Clothing: [
        { Name: "Jacket", SKU: "JK-1", Price: "2999.00", Category: "Apparel" },
      ],
    });

    const result = parseExcelBuffer(buffer, "XLSX", "Clothing");
    expect(result.availableSheets).toEqual(["Electronics", "Clothing"]);
    expect(result.selectedSheet).toBe("Clothing");
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].rawData.Name).toBe("Jacket");
    expect(result.suggestedMapping.sku).toBe("SKU");
  });

  it("rejects unknown worksheet and invalid Excel buffers", () => {
    const buffer = buildXlsxBuffer({ Sheet1: [{ Name: "A" }] });
    expect(() => parseExcelBuffer(buffer, "XLSX", "Missing")).toThrow();
    expect(() => parseExcelBuffer(Buffer.from("corrupt"), "XLSX")).toThrow();
  });
});

describe("XML Parser & XXE Protection", () => {
  it("parses valid product XML records", () => {
    const xml = `
      <catalog>
        <product>
          <name>Headphones</name>
          <sku>HP-100</sku>
          <price>1499.00</price>
          <category>Audio</category>
        </product>
        <product>
          <name>Speaker</name>
          <sku>SP-200</sku>
          <price>2499.00</price>
          <category>Audio</category>
        </product>
      </catalog>
    `;
    const result = parseXmlBuffer(Buffer.from(xml));
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].rawData.sku).toBe("HP-100");
    expect(result.suggestedMapping.price).toBe("price");
  });

  it("rejects malformed XML", () => {
    expect(() =>
      parseXmlBuffer(Buffer.from("<catalog><product><name>Broken</catalog>")),
    ).toThrow();
  });

  it("blocks XXE and DTD entity expansion attacks", () => {
    const xxePayload = `
      <?xml version="1.0"?>
      <!DOCTYPE foo [
        <!ENTITY xxe SYSTEM "file:///etc/passwd">
      ]>
      <products><product><name>&xxe;</name></product></products>
    `;
    expect(() => parseXmlBuffer(Buffer.from(xxePayload))).toThrow(/external entities/i);

    const customEntity = `<products><product><name>&secret;</name></product></products>`;
    expect(() => parseXmlBuffer(Buffer.from(customEntity))).toThrow(
      /external entities/i,
    );
  });
});

describe("PDF Parser & OCR Handling", () => {
  it("extracts tabular product rows from selectable text PDF", async () => {
    const result = await parsePdfBuffer(Buffer.from("%PDF-1.4\nTEXT"));
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].rawData.sku).toBe("CS-001");
    expect(result.requiresManualReview).toBe(true);
  });

  it("throws when scanned PDF has no OCR provider configured", async () => {
    await expect(
      parsePdfBuffer(Buffer.from("%PDF-1.4\nSCANNED")),
    ).rejects.toThrow(/OCR/i);
  });

  it("uses mocked OCR provider for scanned PDFs and flags manual review", async () => {
    const mockOcr: OcrProvider = {
      isConfigured: () => true,
      extractText: vi.fn(async () => ({
        text: "name | sku | price | category\nScanned Item | SC-01 | 199.00 | Misc",
        confidence: "LOW" as const,
      })),
    };

    const result = await parsePdfBuffer(
      Buffer.from("%PDF-1.4\nSCANNED"),
      mockOcr,
    );
    expect(mockOcr.extractText).toHaveBeenCalledOnce();
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].needsReview).toBe(true);
    expect(result.requiresManualReview).toBe(true);
  });

  it("rejects corrupt PDFs cleanly", async () => {
    await expect(
      parsePdfBuffer(Buffer.from("%PDF-1.4\nCORRUPT")),
    ).rejects.toThrow(/PDF/i);
  });
});

describe("BulkImportService Validation, Duplicates & Integration", () => {
  function createMocks() {
    const jobState = {
      id: "job_1",
      adminId: "admin_1",
      fileName: "test.xlsx",
      storedFilePath: null as string | null,
      fileType: "XLSX" as const,
      fileSizeBytes: 100,
      selectedSheet: "Sheet1",
      availableSheets: ["Sheet1"],
      availableColumns: ["name", "sku", "price", "compareAtPrice", "category", "stockQuantity"],
      columnMapping: {
        name: "name",
        sku: "sku",
        price: "price",
        compareAtPrice: "compareAtPrice",
        category: "category",
        stockQuantity: "stockQuantity",
      },
      status: "PARSED" as const,
      duplicatePolicy: "SKIP" as const,
      updateInventoryOnDuplicate: false,
      idempotencyKey: null,
      totalRows: 4,
      validRows: 0,
      invalidRows: 0,
      duplicateRows: 0,
      successfulRows: 0,
      failedRows: 0,
      skippedRows: 0,
      extractionConfidence: null,
      requiresManualReview: false,
      errorReportRef: null,
      errorMessage: null,
      expiresAt: null,
      startedAt: null,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const rows = [
      {
        id: "r1",
        jobId: "job_1",
        rowNumber: 1,
        rawData: { name: "Valid Item", sku: "NEW-1", price: "500.00", category: "Electronics", stockQuantity: "15" },
        mappedData: null,
        sku: null,
        status: "PENDING" as const,
        needsReview: false,
        reviewApproved: false,
        validationErrors: null,
        warnings: null,
        productId: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "r2",
        jobId: "job_1",
        rowNumber: 2,
        rawData: { name: "Bad Price", sku: "BAD-1", price: "-10", category: "Electronics" },
        mappedData: null,
        sku: null,
        status: "PENDING" as const,
        needsReview: false,
        reviewApproved: false,
        validationErrors: null,
        warnings: null,
        productId: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "r3",
        jobId: "job_1",
        rowNumber: 3,
        rawData: { name: "Missing Cat", sku: "MC-1", price: "200.00", category: "NoSuchCat" },
        mappedData: null,
        sku: null,
        status: "PENDING" as const,
        needsReview: false,
        reviewApproved: false,
        validationErrors: null,
        warnings: null,
        productId: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "r4",
        jobId: "job_1",
        rowNumber: 4,
        rawData: { name: "Existing", sku: "EX-1", price: "100.00", category: "Electronics" },
        mappedData: null,
        sku: null,
        status: "PENDING" as const,
        needsReview: false,
        reviewApproved: false,
        validationErrors: null,
        warnings: null,
        productId: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const repo = {
      findJobById: vi.fn(async () => ({ ...jobState })),
      findJobByIdempotencyKey: vi.fn(async () => null),
      findAllRowsByJobId: vi.fn(async () => rows),
      findAllCategories: vi.fn(async () => [
        { id: 1, name: "Electronics", slug: "electronics", isActive: true },
      ]),
      findExistingProductsBySkus: vi.fn(async () => [
        { id: "prod_ex", sku: "EX-1", name: "Existing", price: { toFixed: () => "100.00" } },
      ]),
      updateRowsBulk: vi.fn(async (updates) => {
        for (const u of updates) {
          const r = rows.find((x) => x.id === u.id);
          if (r) Object.assign(r, u);
        }
      }),
      updateRowResult: vi.fn(async (id, data) => {
        const r = rows.find((x) => x.id === id);
        if (r) Object.assign(r, data);
      }),
      updateJob: vi.fn(async (_id, data) => {
        Object.assign(jobState, data);
        return { ...jobState };
      }),
      claimJobForProcessing: vi.fn(async (_id, data) => {
        if (jobState.status !== "VALIDATED") return false;
        Object.assign(jobState, { status: "QUEUED", ...data });
        return true;
      }),
      createAuditLog: vi.fn(async () => undefined),
      createExternalProductImages: vi.fn(async () => undefined),
    };

    const productService = {
      create: vi.fn(async (input) => ({ id: "prod_new_1", ...input })),
      update: vi.fn(async (id, input) => ({ id, sku: "EX-1", ...input })),
    };

    const productRepo = {
      findBySku: vi.fn(async (sku: string) =>
        sku === "EX-1"
          ? { id: "prod_ex", sku: "EX-1", name: "Existing", price: { toFixed: () => "100.00" } }
          : null,
      ),
    };

    const inventoryService = {
      addStock: vi.fn(async () => ({})),
    };

    const service = new BulkImportService(
      repo as never,
      productService as never,
      productRepo as never,
      inventoryService as never,
    );

    return { service, repo, productService, inventoryService, jobState, rows };
  }

  it("validates rows, catches invalid prices/missing categories, and detects duplicates", async () => {
    const { service } = createMocks();
    const result = await service.validateJob(
      "job_1",
      { duplicatePolicy: "SKIP", updateInventoryOnDuplicate: false },
      "admin_1",
    );

    expect(result.status).toBe("VALIDATED");
    expect(result.validRows).toBe(1);
    expect(result.invalidRows).toBe(2);
    expect(result.duplicateRows).toBe(1);
  });

  it("imports valid rows via ProductService + InventoryService and skips duplicates by default", async () => {
    const { service, productService, inventoryService } = createMocks();
    await service.validateJob(
      "job_1",
      { duplicatePolicy: "SKIP", updateInventoryOnDuplicate: false },
      "admin_1",
    );

    const finalJob = await service.confirmImport(
      "job_1",
      { duplicatePolicy: "SKIP", updateInventoryOnDuplicate: false },
      "admin_1",
      { runInline: true },
    );

    expect(productService.create).toHaveBeenCalledOnce();
    expect(inventoryService.addStock).toHaveBeenCalledWith(
      "prod_new_1",
      expect.objectContaining({ quantity: 15 }),
      "admin_1",
    );
    expect(productService.update).not.toHaveBeenCalled();
    expect(finalJob.successfulRows).toBe(1);
    expect(finalJob.skippedRows).toBe(3); // 2 invalid + 1 duplicate
    expect(finalJob.status).toBe("PARTIALLY_COMPLETED");
  });

  it("updates duplicates only when explicitly selected and skips inventory unless opted in", async () => {
    const { service, productService, inventoryService } = createMocks();
    await service.validateJob(
      "job_1",
      { duplicatePolicy: "UPDATE", updateInventoryOnDuplicate: false },
      "admin_1",
    );

    const finalJob = await service.confirmImport(
      "job_1",
      { duplicatePolicy: "UPDATE", updateInventoryOnDuplicate: false },
      "admin_1",
      { runInline: true },
    );

    expect(productService.update).toHaveBeenCalledOnce();
    // Only called once for NEW-1, NOT for existing EX-1
    expect(inventoryService.addStock).toHaveBeenCalledOnce();
    expect(finalJob.successfulRows).toBe(2);
  });

  it("blocks confirmation when manual review is required", async () => {
    const { service, jobState } = createMocks();
    jobState.status = "VALIDATED";
    jobState.requiresManualReview = true;

    await expect(
      service.confirmImport("job_1", {}, "admin_1"),
    ).rejects.toThrow(/manual review/i);
  });
});
