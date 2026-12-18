const DEFAULT_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const DEFAULT_FILES_PER_REQUEST = 5;
const DEFAULT_IMAGES_PER_PRODUCT = 20;

function readPositiveInteger(
  name: string,
  value: string | undefined,
  defaultValue: number,
  maximum: number,
): number {
  if (value === undefined || value.trim() === "") return defaultValue;

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(`${name} must be an integer between 1 and ${maximum}.`);
  }
  return parsed;
}

export const PRODUCT_IMAGE_LIMITS = {
  maxFileSizeBytes: readPositiveInteger(
    "VITE_PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES",
    import.meta.env.VITE_PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES,
    DEFAULT_FILE_SIZE_BYTES,
    20 * 1024 * 1024,
  ),
  maxFilesPerRequest: readPositiveInteger(
    "VITE_PRODUCT_IMAGE_MAX_FILES_PER_REQUEST",
    import.meta.env.VITE_PRODUCT_IMAGE_MAX_FILES_PER_REQUEST,
    DEFAULT_FILES_PER_REQUEST,
    10,
  ),
  maxImagesPerProduct: readPositiveInteger(
    "VITE_PRODUCT_IMAGE_MAX_PER_PRODUCT",
    import.meta.env.VITE_PRODUCT_IMAGE_MAX_PER_PRODUCT,
    DEFAULT_IMAGES_PER_PRODUCT,
    100,
  ),
  maxAltTextLength: 255,
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;
