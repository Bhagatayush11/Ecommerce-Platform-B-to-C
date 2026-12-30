import * as XLSX from "xlsx";
import { APP_CONSTANTS, BULK_IMPORT_ERROR_MESSAGES } from "../../../common/constants";
import { badRequest } from "../../../common/errors/http-errors";
import type { BulkImportFileType, ParseResult, ParsedProductRow } from "../bulk-import.types";
import { suggestColumnMapping, verifyFileSignature } from "../bulk-import.validation";

export function parseExcelBuffer(
  buffer: Buffer,
  fileType: Extract<BulkImportFileType, "XLSX" | "XLS">,
  selectedSheetName?: string,
): ParseResult {
  if (!verifyFileSignature(buffer, fileType)) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_EXCEL);
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: "buffer",
      cellFormula: false,
      cellHTML: false,
      cellStyles: false,
      cellDates: false,
      sheetRows: APP_CONSTANTS.BULK_IMPORT_MAX_ROWS + 2,
    });
  } catch {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_EXCEL);
  }

  const availableSheets = workbook.SheetNames ?? [];
  if (availableSheets.length === 0) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_EXCEL);
  }

  const targetSheetName = selectedSheetName ?? availableSheets[0];
  if (!availableSheets.includes(targetSheetName)) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.SHEET_NOT_FOUND);
  }

  const sheet = workbook.Sheets[targetSheetName];
  if (!sheet) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_EXCEL);
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
    raw: false,
  });

  if (matrix.length === 0) {
    return {
      fileType,
      rows: [],
      availableColumns: [],
      availableSheets,
      selectedSheet: targetSheetName,
      suggestedMapping: {},
    };
  }

  const headerRow = matrix[0] ?? [];
  const availableColumns = headerRow
    .map((cell, index) => {
      const text = String(cell ?? "").trim();
      return text || `Column_${index + 1}`;
    })
    .filter(Boolean);

  const dataRows = matrix.slice(1);
  if (dataRows.length > APP_CONSTANTS.BULK_IMPORT_MAX_ROWS) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.ROW_LIMIT_EXCEEDED);
  }

  const rows: ParsedProductRow[] = [];
  for (let i = 0; i < dataRows.length; i++) {
    const rawCells = dataRows[i] ?? [];
    const record: Record<string, unknown> = {};
    let hasValue = false;

    for (let colIdx = 0; colIdx < availableColumns.length; colIdx++) {
      const colName = availableColumns[colIdx];
      const cellValue = rawCells[colIdx];
      const normalized =
        cellValue === undefined || cellValue === null
          ? ""
          : String(cellValue).trim();
      if (normalized !== "") hasValue = true;
      record[colName] = normalized;
    }

    if (hasValue) {
      rows.push({
        rowNumber: i + 1,
        rawData: record,
      });
    }
  }

  return {
    fileType,
    rows,
    availableColumns,
    availableSheets,
    selectedSheet: targetSheetName,
    suggestedMapping: suggestColumnMapping(availableColumns),
  };
}
