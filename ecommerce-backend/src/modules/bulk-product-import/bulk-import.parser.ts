import type {
  BulkImportFileType,
  OcrProvider,
  ParseResult,
} from "./bulk-import.types";
import { parseExcelBuffer } from "./parsers/excel.parser";
import { parsePdfBuffer, UnconfiguredOcrProvider } from "./parsers/pdf.parser";
import { parseXmlBuffer } from "./parsers/xml.parser";

export interface ParseFileOptions {
  sheetName?: string;
  recordElement?: string;
  ocrProvider?: OcrProvider;
}

export async function parseImportFile(
  buffer: Buffer,
  fileType: BulkImportFileType,
  options: ParseFileOptions = {},
): Promise<ParseResult> {
  switch (fileType) {
    case "XLSX":
    case "XLS":
      return parseExcelBuffer(buffer, fileType, options.sheetName);
    case "XML":
      return parseXmlBuffer(buffer, options.recordElement);
    case "PDF":
      return parsePdfBuffer(
        buffer,
        options.ocrProvider ?? new UnconfiguredOcrProvider(),
      );
  }
}
