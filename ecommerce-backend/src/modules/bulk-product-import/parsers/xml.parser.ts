import { XMLParser, XMLValidator } from "fast-xml-parser";
import { APP_CONSTANTS, BULK_IMPORT_ERROR_MESSAGES } from "../../../common/constants";
import { badRequest } from "../../../common/errors/http-errors";
import type { ParseResult, ParsedProductRow } from "../bulk-import.types";
import { suggestColumnMapping } from "../bulk-import.validation";

const FORBIDDEN_XML_PATTERNS = [
  /<!DOCTYPE\b/i,
  /<!ENTITY\b/i,
  /SYSTEM\s+["']/i,
  /PUBLIC\s+["']/i,
  /&\w+;/i, // Reject entity references beyond the 5 standard XML ones below
];

const STANDARD_ENTITIES = new Set(["amp", "lt", "gt", "quot", "apos"]);

function assertNoXxeOrEntityExpansion(xml: string): void {
  if (/<!DOCTYPE\b/i.test(xml) || /<!ENTITY\b/i.test(xml)) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.XML_XXE_DETECTED);
  }

  // Check for any custom entity references like &xxe; or %xxe;
  const entityMatches = xml.matchAll(/&([A-Za-z_][A-Za-z0-9._-]*);/g);
  for (const match of entityMatches) {
    if (!STANDARD_ENTITIES.has(match[1])) {
      throw badRequest(BULK_IMPORT_ERROR_MESSAGES.XML_XXE_DETECTED);
    }
  }

  if (/%[A-Za-z_][A-Za-z0-9._-]*;/.test(xml)) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.XML_XXE_DETECTED);
  }

  // Keep reference to FORBIDDEN_XML_PATTERNS unused warning away by checking SYSTEM/PUBLIC
  if (FORBIDDEN_XML_PATTERNS[2].test(xml) || FORBIDDEN_XML_PATTERNS[3].test(xml)) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.XML_XXE_DETECTED);
  }
}

function measureObjectDepth(value: unknown, current = 0): number {
  if (current > APP_CONSTANTS.BULK_IMPORT_MAX_XML_DEPTH) return current;
  if (!value || typeof value !== "object") return current;
  let max = current;
  for (const child of Object.values(value as Record<string, unknown>)) {
    const depth = measureObjectDepth(child, current + 1);
    if (depth > max) max = depth;
    if (max > APP_CONSTANTS.BULK_IMPORT_MAX_XML_DEPTH) return max;
  }
  return max;
}

function flattenRecord(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) {
      result[key] = "";
    } else if (Array.isArray(value)) {
      result[key] = value
        .map((item) =>
          typeof item === "object" && item !== null
            ? JSON.stringify(item)
            : String(item),
        )
        .join(", ");
    } else if (typeof value === "object") {
      // Handle nested <images><image>...</image></images> cleanly
      const entries = Object.values(value as Record<string, unknown>);
      if (
        entries.length === 1 &&
        (Array.isArray(entries[0]) || typeof entries[0] === "string")
      ) {
        result[key] = Array.isArray(entries[0])
          ? entries[0].map(String).join(", ")
          : String(entries[0]);
      } else {
        result[key] = JSON.stringify(value);
      }
    } else {
      result[key] = String(value).trim();
    }
  }
  return result;
}

function extractRecordArray(
  root: unknown,
  preferredElement?: string,
): Record<string, unknown>[] {
  if (!root || typeof root !== "object") return [];

  if (preferredElement) {
    const found = findElementsByName(root, preferredElement);
    if (found.length > 0) return found;
  }

  // Common product catalog element names
  for (const candidate of ["product", "item", "record", "entry", "row"]) {
    const found = findElementsByName(root, candidate);
    if (found.length > 0) return found;
  }

  // Fallback: first array of objects found in tree
  const queue: unknown[] = [root];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || typeof current !== "object") continue;
    for (const value of Object.values(current as Record<string, unknown>)) {
      if (
        Array.isArray(value) &&
        value.length > 0 &&
        typeof value[0] === "object" &&
        value[0] !== null
      ) {
        return value as Record<string, unknown>[];
      }
      if (value && typeof value === "object") queue.push(value);
    }
  }

  return [];
}

function findElementsByName(
  node: unknown,
  targetName: string,
): Record<string, unknown>[] {
  if (!node || typeof node !== "object") return [];
  const obj = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    if (key.toLowerCase() === targetName.toLowerCase()) {
      if (Array.isArray(value)) {
        return value.filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null,
        );
      }
      if (typeof value === "object" && value !== null) {
        return [value as Record<string, unknown>];
      }
    }
    if (typeof value === "object" && value !== null) {
      const nested = findElementsByName(value, targetName);
      if (nested.length > 0) return nested;
    }
  }
  return [];
}

export function parseXmlBuffer(
  buffer: Buffer,
  recordElement?: string,
): ParseResult {
  const xmlText = buffer.toString("utf8").replace(/^\uFEFF/, "").trim();
  if (!xmlText) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_XML);
  }

  assertNoXxeOrEntityExpansion(xmlText);

  const validation = XMLValidator.validate(xmlText);
  if (validation !== true) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_XML);
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    processEntities: false,
  });

  let parsed: unknown;
  try {
    parsed = parser.parse(xmlText);
  } catch {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_XML);
  }

  if (measureObjectDepth(parsed) > APP_CONSTANTS.BULK_IMPORT_MAX_XML_DEPTH) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.INVALID_XML);
  }

  const rawRecords = extractRecordArray(parsed, recordElement);
  if (rawRecords.length > APP_CONSTANTS.BULK_IMPORT_MAX_ROWS) {
    throw badRequest(BULK_IMPORT_ERROR_MESSAGES.ROW_LIMIT_EXCEEDED);
  }

  const columnSet = new Set<string>();
  const rows: ParsedProductRow[] = rawRecords.map((rec, index) => {
    const flat = flattenRecord(rec);
    for (const key of Object.keys(flat)) columnSet.add(key);
    return {
      rowNumber: index + 1,
      rawData: flat,
    };
  });

  const availableColumns = Array.from(columnSet);

  return {
    fileType: "XML",
    rows,
    availableColumns,
    suggestedMapping: suggestColumnMapping(availableColumns),
  };
}
