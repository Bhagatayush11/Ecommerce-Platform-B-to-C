import { z } from "zod";
import { APP_CONSTANTS, VALIDATION_LIMITS } from "../../common/constants";
import { env } from "../../config/env";

const resourceId = z
  .string()
  .trim()
  .min(1)
  .max(VALIDATION_LIMITS.ID_MAX_LENGTH);

const altText = z.string().trim().max(255).nullable();

export const productImageProductParamsSchema = z
  .object({ productId: resourceId })
  .strict();

export const productImageParamsSchema = z
  .object({ imageId: resourceId })
  .strict();

export const productImagePairParamsSchema = z
  .object({
    productId: resourceId,
    imageId: resourceId,
  })
  .strict();

const altTexts = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  },
  z
    .array(altText)
    .max(env.PRODUCT_IMAGE_MAX_FILES_PER_REQUEST)
    .optional(),
);

export const uploadProductImagesMetadataSchema = z
  .object({ altTexts })
  .strict();

export const updateProductImageSchema = z
  .object({
    altText: altText.optional(),
    variantId: resourceId.nullable().optional(),
    position: z
      .number()
      .int()
      .min(0)
      .max(4_294_967_295)
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one image field must be provided.",
  });

export const reorderProductImagesSchema = z
  .object({
    imageIds: z
      .array(resourceId)
      .min(1)
      .max(env.PRODUCT_IMAGE_MAX_PER_PRODUCT),
  })
  .strict()
  .refine((value) => new Set(value.imageIds).size === value.imageIds.length, {
    message: "Image IDs must not contain duplicates.",
    path: ["imageIds"],
  });

export function detectProductImageMimeType(
  buffer: Buffer,
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    return "image/png";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export const productImageUploadLimits = {
  maxFileSizeBytes: env.PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES,
  maxFilesPerRequest: env.PRODUCT_IMAGE_MAX_FILES_PER_REQUEST,
  maxImagesPerProduct: env.PRODUCT_IMAGE_MAX_PER_PRODUCT,
  maxAltTextLength: APP_CONSTANTS.PRODUCT_IMAGE_ALT_TEXT_MAX_LENGTH,
} as const;

export type ProductImageProductParams = z.infer<
  typeof productImageProductParamsSchema
>;
export type ProductImageParams = z.infer<typeof productImageParamsSchema>;
export type ProductImagePairParams = z.infer<
  typeof productImagePairParamsSchema
>;
export type UploadProductImagesMetadata = z.infer<
  typeof uploadProductImagesMetadataSchema
>;
export type UpdateProductImageInput = z.infer<
  typeof updateProductImageSchema
>;
export type ReorderProductImagesInput = z.infer<
  typeof reorderProductImagesSchema
>;