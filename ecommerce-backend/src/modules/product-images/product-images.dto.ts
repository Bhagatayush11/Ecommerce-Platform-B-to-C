import type { ProductImageRecord } from "./product-images.select";

export interface ProductImageResponseDTO {
  id: string;
  productId: string;
  variantId: string | null;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductImageListDTO {
  data: ProductImageResponseDTO[];
}

export function toProductImageResponseDTO(
  image: ProductImageRecord,
): ProductImageResponseDTO {
  return {
    id: image.id,
    productId: image.productId,
    variantId: image.variantId ?? null,
    imageUrl: image.imageUrl,
    altText: image.altText,
    isPrimary: image.isPrimary,
    position: image.position,
    createdAt: image.createdAt,
    updatedAt: image.updatedAt,
  };
}
