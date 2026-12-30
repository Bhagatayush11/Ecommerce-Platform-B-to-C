import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import os from "os";
import { logger } from "../../config/logger";
import type { BulkImportFileType } from "./bulk-import.types";

const BASE_UPLOAD_DIR = path.resolve(
  os.tmpdir(),
  "ecommerce-bulk-import-uploads",
);

const FILE_EXT: Record<BulkImportFileType, string> = {
  XLSX: ".xlsx",
  XLS: ".xls",
  XML: ".xml",
  PDF: ".pdf",
};

function resolveSafePath(fileName: string): string {
  const safeBase = path.basename(fileName);
  const resolved = path.resolve(BASE_UPLOAD_DIR, safeBase);
  if (!resolved.startsWith(BASE_UPLOAD_DIR + path.sep)) {
    throw new Error("Invalid storage path detected.");
  }
  return resolved;
}

export async function saveTempImportFile(
  buffer: Buffer,
  fileType: BulkImportFileType,
): Promise<string> {
  await fs.mkdir(BASE_UPLOAD_DIR, { recursive: true });
  const uniqueName = `${Date.now()}-${crypto.randomUUID()}${FILE_EXT[fileType]}`;
  const targetPath = resolveSafePath(uniqueName);
  await fs.writeFile(targetPath, buffer, { mode: 0o600 });
  return targetPath;
}

export async function readTempImportFile(storedPath: string): Promise<Buffer> {
  const resolved = resolveSafePath(path.basename(storedPath));
  return fs.readFile(resolved);
}

export async function deleteTempImportFile(
  storedPath: string | null | undefined,
): Promise<void> {
  if (!storedPath) return;
  try {
    const resolved = resolveSafePath(path.basename(storedPath));
    await fs.unlink(resolved);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      logger.warn(
        { event: "bulk_import.temp_file.cleanup_failed", err: error },
        "Failed to clean up temporary bulk import file",
      );
    }
  }
}
