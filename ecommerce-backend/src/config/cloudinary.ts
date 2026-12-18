import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { env } from "./env";

export interface CloudinaryImageAsset {
  imageUrl: string;
  publicId: string;
}

export class CloudinaryNotConfiguredError extends Error {
  constructor() {
    super("Cloudinary is not configured.");
    this.name = "CloudinaryNotConfiguredError";
  }
}

export class CloudinaryOperationError extends Error {
  constructor(operation: "upload" | "delete") {
    super(`Cloudinary ${operation} operation failed.`);
    this.name = "CloudinaryOperationError";
  }
}

const cloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET,
);

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export function isCloudinaryConfigured(): boolean {
  return cloudinaryConfigured;
}

export function uploadProductImage(
  buffer: Buffer,
  productId: string,
): Promise<CloudinaryImageAsset> {
  if (!cloudinaryConfigured) {
    return Promise.reject(new CloudinaryNotConfiguredError());
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `products/${productId}`,
        public_id: randomUUID(),
        resource_type: "image",
        overwrite: false,
        unique_filename: false,
        use_filename: false,
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => {
        if (error || !result) {
          reject(new CloudinaryOperationError("upload"));
          return;
        }

        resolve({
          imageUrl: result.secure_url,
          publicId: result.public_id,
        });
      },
    );
    uploadStream.end(buffer);
  });
}

export async function deleteProductImage(publicId: string): Promise<void> {
  if (!cloudinaryConfigured) {
    throw new CloudinaryNotConfiguredError();
  }

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found") {
    throw new CloudinaryOperationError("delete");
  }
}
