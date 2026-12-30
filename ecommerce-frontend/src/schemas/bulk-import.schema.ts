import { z } from "zod";
import { BULK_IMPORT_MAX_FILE_SIZE_BYTES } from "../constants/bulk-import.constants";

const ALLOWED_EXTENSIONS = [".xlsx", ".xls", ".xml", ".pdf"];

export const importFileSchema = z
  .instanceof(File)
  .refine(
    (file) =>
      ALLOWED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext)),
    { message: "Only .xlsx, .xls, .xml, and .pdf files are supported." },
  )
  .refine((file) => file.size > 0, {
    message: "The selected file is empty.",
  })
  .refine((file) => file.size <= BULK_IMPORT_MAX_FILE_SIZE_BYTES, {
    message: "File exceeds the maximum allowed size of 10 MB.",
  });

export const duplicatePolicySchema = z.enum(["SKIP", "UPDATE", "REJECT"]);
