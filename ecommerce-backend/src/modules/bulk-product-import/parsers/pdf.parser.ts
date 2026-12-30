import { PDFParse } from "pdf-parse";
import { APP_CONSTANTS, BULK_IMPORT_ERROR_MESSAGES } from "../../../common/constants";
import { badRequest } from "../../../common/errors/http-errors";
import type {
  BulkImportConfidence,
  OcrProvider,
  ParseResult,
  ParsedProductRow,
} from "../bulk-import.types";
import { suggestColumnMapping } from "../bulk-import.validation";

export class UnconfiguredOcrProvider implements OcrProvider {
  isConfigured(): boolean {
    return false;
  }

  async extractText(): Promise<{ text: string; confidence: BulkImportConfidence }> {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.PDF_SCANNED_OCR_UNAVAILABLE);
  }
}

function splitDelimitedLine(line: string): string[] {
  if (line.includes("|")) {
    return line
      .split("|")
      .map((cell) => cell.trim())
      .filter((cell, idx, arr) => !(cell === "" && (idx === 0 || idx === arr.length - 1)));
  }
  if (line.includes("\t")) {
    return line.split("\t").map((cell) => cell.trim());
  }
  if (line.includes(",")) {
    return line.split(",").map((cell) => cell.trim());
  }
  return line.split(/\s{2,}/).map((cell) => cell.trim()).filter(Boolean);
}

function parseTabularLines(
  text: string,
  confidence: BulkImportConfidence,
): { rows: ParsedProductRow[]; columns: string[]; requiresManualReview: boolean } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], columns: [], requiresManualReview: true };
  }

  // Try key:value block parsing if document uses labeled product blocks
  const kvRows = tryParseKeyValueBlocks(lines);
  if (kvRows && kvRows.rows.length > 0) {
    return {
      rows: kvRows.rows.map((r) => ({
        ...r,
        needsReview: true,
        warnings: [
          ...(r.warnings ?? []),
          "Extracted from PDF key-value text. Please verify before importing.",
        ],
      })),
      columns: kvRows.columns,
      requiresManualReview: true,
    };
  }

  // Tabular line parsing (header + rows separated by |, tab, comma, or multi-space)
  const headerIdx = lines.findIndex((line) => splitDelimitedLine(line).length >= 2);
  if (headerIdx === -1) {
    return { rows: [], columns: [], requiresManualReview: true };
  }

  const columns = splitDelimitedLine(lines[headerIdx]).map(
    (col, idx) => col || `Column_${idx + 1}`,
  );
  const rows: ParsedProductRow[] = [];
  let requiresManualReview = confidence !== "HIGH";

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = splitDelimitedLine(lines[i]);
    if (cells.length === 0) continue;

    const record: Record<string, unknown> = {};
    const warnings: string[] = [];
    let needsReview = confidence !== "HIGH";

    if (cells.length !== columns.length) {
      needsReview = true;
      requiresManualReview = true;
      warnings.push(
        `Column count mismatch (expected ${columns.length}, found ${cells.length}). Please review.`,
      );
    }

    for (let c = 0; c < columns.length; c++) {
      record[columns[c]] = cells[c] ?? "";
    }

    rows.push({
      rowNumber: rows.length + 1,
      rawData: record,
      needsReview,
      warnings,
    });
  }

  return { rows, columns, requiresManualReview: requiresManualReview || rows.some((r) => r.needsReview) };
}

function tryParseKeyValueBlocks(
  lines: string[],
): { rows: ParsedProductRow[]; columns: string[] } | null {
  const kvLineRegex = /^([A-Za-z][A-Za-z0-9 _-]{1,40})\s*:\s*(.+)$/;
  const matchedCount = lines.filter((l) => kvLineRegex.test(l)).length;
  if (matchedCount < 2 || matchedCount / lines.length < 0.5) return null;

  const records: Record<string, unknown>[] = [];
  let current: Record<string, unknown> = {};
  const columns = new Set<string>();

  for (const line of lines) {
    const match = line.match(kvLineRegex);
    if (!match) {
      if (Object.keys(current).length > 0) {
        records.push(current);
        current = {};
      }
      continue;
    }
    const key = match[1].trim();
    const val = match[2].trim();
    if (key in current) {
      records.push(current);
      current = {};
    }
    current[key] = val;
    columns.add(key);
  }
  if (Object.keys(current).length > 0) records.push(current);

  if (records.length === 0) return null;
  return {
    rows: records.map((rawData, idx) => ({ rowNumber: idx + 1, rawData })),
    columns: Array.from(columns),
  };
}

export async function parsePdfBuffer(
  buffer: Buffer,
  ocrProvider: OcrProvider = new UnconfiguredOcrProvider(),
): Promise<ParseResult> {
  let extractedText = "";
  let pageCount = 0;

  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: new Uint8Array(buffer) });
    const result = await parser.getText();
    extractedText = (result.text ?? "").trim();
    pageCount = result.total ?? 0;
  } catch {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_PDF);
  } finally {
    if (parser) {
      await parser.destroy().catch(() => undefined);
    }
  }

  let confidence: BulkImportConfidence = "MEDIUM";
  let isScanned = false;

  if (extractedText.length < 20) {
    isScanned = true;
    if (!ocrProvider.isConfigured()) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.PDF_SCANNED_OCR_UNAVAILABLE);
    }
    const ocrResult = await ocrProvider.extractText(buffer);
    extractedText = ocrResult.text.trim();
    confidence = ocrResult.confidence === "HIGH" ? "MEDIUM" : "LOW";
  }

  if (pageCount > APP_CONSTANTS.BULK_IMPORT_MAX_PDF_PAGES) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_PDF);
  }

  const parsed = parseTabularLines(extractedText, confidence);
  if (parsed.rows.length > APP_CONSTANTS.BULK_IMPORT_MAX_ROWS) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.ROW_LIMIT_EXCEEDED);
  }

  // Never auto-import PDFs without manual review flag when OCR or uncertain extraction occurred
  const rows = parsed.rows.map((row) => ({
    ...row,
    needsReview: isScanned ? true : Boolean(row.needsReview),
    warnings: isScanned
      ? [
          ...(row.warnings ?? []),
          "Extracted via OCR from a scanned PDF. Manual review required.",
        ]
      : row.warnings ?? [],
  }));

  return {
    fileType: "PDF",
    rows,
    availableColumns: parsed.columns,
    extractionConfidence: confidence,
    requiresManualReview: isScanned || parsed.requiresManualReview || rows.some((r) => r.needsReview),
    suggestedMapping: suggestColumnMapping(parsed.columns),
  };
}
