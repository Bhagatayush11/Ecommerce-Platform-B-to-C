import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ImagePlus,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../common/Button";
import { EmptyState } from "../common/EmptyState";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";
import { Modal } from "../common/Modal";
import { TextInput } from "../common/TextInput";
import { Toast } from "../common/Toast";
import { PRODUCT_IMAGE_LIMITS } from "../../constants/product-image.constants";
import { productImageService } from "../../services/product-image.service";
import type { ProductListItem } from "../../types/catalog";
import { toApiError } from "../../utils/api-error";

interface ProductImageManagerProps {
  product: ProductListItem | null;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
}

function formatFileSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function ProductImageManager({
  canDelete,
  canUpdate,
  onClose,
  product,
}: ProductImageManagerProps) {
  const queryClient = useQueryClient();
  const productId = product?.id;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [altTexts, setAltTexts] = useState<string[]>([]);
  const [altTextDrafts, setAltTextDrafts] = useState<Record<string, string>>(
    {},
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageToDelete, setImageToDelete] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const previews = useMemo(
    () =>
      selectedFiles.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [selectedFiles],
  );

  useEffect(
    () => () => previews.forEach(({ url }) => URL.revokeObjectURL(url)),
    [previews],
  );

  const imagesQuery = useQuery({
    queryKey: ["admin", "product-images", productId],
    queryFn: () => productImageService.listByProduct(productId ?? ""),
    enabled: Boolean(productId),
  });
  const images = imagesQuery.data?.data ?? [];
  const remainingSlots = Math.max(
    0,
    PRODUCT_IMAGE_LIMITS.maxImagesPerProduct - images.length,
  );
  const maxSelectionCount = Math.min(
    PRODUCT_IMAGE_LIMITS.maxFilesPerRequest,
    remainingSlots,
  );

  function invalidateProductImageData(id: string) {
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["admin", "product-images", id],
      }),
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
    ]);
  }

  const uploadMutation = useMutation({
    mutationFn: ({
      id,
      files,
      texts,
    }: {
      id: string;
      files: File[];
      texts: Array<string | null>;
    }) => productImageService.upload(id, files, texts),
    onSuccess: async (_data, variables) =>
      invalidateProductImageData(variables.id),
  });
  const primaryMutation = useMutation({
    mutationFn: ({ id, imageId }: { id: string; imageId: string }) =>
      productImageService.setPrimary(id, imageId),
    onSuccess: async (_data, variables) =>
      invalidateProductImageData(variables.id),
  });
  const reorderMutation = useMutation({
    mutationFn: ({ id, imageIds }: { id: string; imageIds: string[] }) =>
      productImageService.reorder(id, imageIds),
    onSuccess: async (_data, variables) =>
      invalidateProductImageData(variables.id),
  });
  const updateMutation = useMutation({
    mutationFn: ({
      imageId,
      altText,
    }: {
      imageId: string;
      altText: string | null;
      productId: string;
    }) => productImageService.update(imageId, { altText }),
    onSuccess: async (_data, variables) =>
      invalidateProductImageData(variables.productId),
  });
  const deleteMutation = useMutation({
    mutationFn: ({
      imageId,
    }: {
      imageId: string;
      productId: string;
    }) => productImageService.delete(imageId),
    onSuccess: async (_data, variables) =>
      invalidateProductImageData(variables.productId),
  });

  const operationError =
    uploadMutation.error ??
    primaryMutation.error ??
    reorderMutation.error ??
    updateMutation.error ??
    deleteMutation.error;
  const isMutating =
    uploadMutation.isPending ||
    primaryMutation.isPending ||
    reorderMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  function handleFileSelection(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;

    const allowedMimeTypes: readonly string[] =
      PRODUCT_IMAGE_LIMITS.allowedMimeTypes;
    const invalidType = files.find(
      (file) => !allowedMimeTypes.includes(file.type),
    );
    if (invalidType) {
      setUploadError(
        `${invalidType.name} is not a supported image. Choose JPEG, PNG, or WebP.`,
      );
      setSelectedFiles([]);
      setAltTexts([]);
      return;
    }

    const oversizedFile = files.find(
      (file) => file.size > PRODUCT_IMAGE_LIMITS.maxFileSizeBytes,
    );
    if (oversizedFile) {
      setUploadError(
        `${oversizedFile.name} exceeds the ${formatFileSize(PRODUCT_IMAGE_LIMITS.maxFileSizeBytes)} per-file limit.`,
      );
      setSelectedFiles([]);
      setAltTexts([]);
      return;
    }

    if (files.length > maxSelectionCount) {
      setUploadError(
        `Choose no more than ${maxSelectionCount} image${maxSelectionCount === 1 ? "" : "s"} for this upload. The product allows ${PRODUCT_IMAGE_LIMITS.maxImagesPerProduct} images total and ${PRODUCT_IMAGE_LIMITS.maxFilesPerRequest} files per request.`,
      );
      setSelectedFiles([]);
      setAltTexts([]);
      return;
    }

    setUploadError(null);
    setSelectedFiles(files);
    setAltTexts(files.map(() => ""));
  }

  async function uploadSelectedFiles() {
    if (!productId || !imagesQuery.isSuccess || selectedFiles.length === 0) {
      return;
    }
    try {
      await uploadMutation.mutateAsync({
        id: productId,
        files: selectedFiles,
        texts: altTexts.map((text) => text.trim() || null),
      });
      setSelectedFiles([]);
      setAltTexts([]);
      setToastMessage("Product images uploaded.");
    } catch {
      // The upload error is shown above the image gallery.
    }
  }

  async function setPrimaryImage(imageId: string) {
    if (!productId) return;
    try {
      await primaryMutation.mutateAsync({ id: productId, imageId });
      setToastMessage("Primary image updated.");
    } catch {
      // The mutation error is shown above the image gallery.
    }
  }

  async function moveImage(index: number, direction: -1 | 1) {
    if (!productId) return;
    const destination = index + direction;
    if (destination < 0 || destination >= images.length) return;

    const orderedImages = [...images];
    const currentImage = orderedImages[index];
    const destinationImage = orderedImages[destination];
    if (!currentImage || !destinationImage) return;
    orderedImages[index] = destinationImage;
    orderedImages[destination] = currentImage;
    try {
      await reorderMutation.mutateAsync({
        id: productId,
        imageIds: orderedImages.map((image) => image.id),
      });
      setToastMessage("Image order updated.");
    } catch {
      // The mutation error is shown above the image gallery.
    }
  }

  async function saveAltText(imageId: string, currentAltText: string | null) {
    if (!productId) return;
    const altText = altTextDrafts[imageId] ?? currentAltText ?? "";
    const normalizedAltText = altText.trim();
    try {
      await updateMutation.mutateAsync({
        imageId,
        altText: normalizedAltText || null,
        productId,
      });
      setAltTextDrafts((drafts) => ({
        ...drafts,
        [imageId]: normalizedAltText,
      }));
      setToastMessage("Image alt text updated.");
    } catch {
      // The mutation error is shown above the image gallery.
    }
  }

  async function deleteImage(imageId: string) {
    if (!productId) return;
    try {
      await deleteMutation.mutateAsync({ imageId, productId });
      setImageToDelete(null);
      setToastMessage("Product image deleted.");
    } catch {
      // The mutation error is shown above the image gallery.
    }
  }

  return (
    <Modal
      onClose={onClose}
      open={Boolean(product)}
      title={product ? `Images · ${product.name}` : "Product images"}
    >
      {product && (
        <div className="grid gap-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
            JPEG, PNG, or WebP · up to{" "}
            {formatFileSize(PRODUCT_IMAGE_LIMITS.maxFileSizeBytes)} each ·{" "}
            {PRODUCT_IMAGE_LIMITS.maxImagesPerProduct} images per product.
            Backend configuration is authoritative.
          </div>

          {imagesQuery.isPending && (
            <LoadingState label="Loading product images" />
          )}
          {imagesQuery.error && (
            <ErrorMessage
              message={toApiError(imagesQuery.error).message}
              onRetry={() => void imagesQuery.refetch()}
            />
          )}
          {operationError && (
            <ErrorMessage message={toApiError(operationError).message} />
          )}
          {uploadError && <ErrorMessage message={uploadError} />}

          {canUpdate && (
            <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
              <div>
                <h3 className="font-semibold text-slate-950">
                  Upload images
                </h3>
                <p className="mt-1 text-sm leading-5 text-slate-600">
                  {remainingSlots} of{" "}
                  {PRODUCT_IMAGE_LIMITS.maxImagesPerProduct} image slots
                  remaining; up to{" "}
                  {PRODUCT_IMAGE_LIMITS.maxFilesPerRequest} files per request.
                </p>
              </div>
              <input
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose JPEG, PNG, or WebP image files"
                className="hidden"
                disabled={
                  !imagesQuery.isSuccess || maxSelectionCount === 0 || isMutating
                }
                multiple
                onChange={(event) => {
                  handleFileSelection(event.currentTarget.files);
                  event.currentTarget.value = "";
                }}
                ref={fileInputRef}
                type="file"
              />
              <div className="flex flex-wrap gap-3">
                <Button
                  disabled={
                    !imagesQuery.isSuccess ||
                    maxSelectionCount === 0 ||
                    isMutating
                  }
                  onClick={() => fileInputRef.current?.click()}
                  variant="secondary"
                >
                  <ImagePlus aria-hidden="true" className="size-4" />
                  Choose images
                </Button>
                {selectedFiles.length > 0 && (
                  <Button
                    disabled={!imagesQuery.isSuccess || isMutating}
                    loading={uploadMutation.isPending}
                    onClick={() => void uploadSelectedFiles()}
                  >
                    <Upload aria-hidden="true" className="size-4" />
                    Upload {selectedFiles.length}
                  </Button>
                )}
              </div>
              {remainingSlots === 0 && (
                <p className="text-sm text-amber-800">
                  The product image limit has been reached. Delete an image
                  before uploading more.
                </p>
              )}
              {previews.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {previews.map(({ file, url }, index) => (
                    <div
                      className="grid gap-2 rounded-xl border border-slate-200 p-3"
                      key={`${file.name}-${file.lastModified}-${index}`}
                    >
                      <img
                        alt={altTexts[index] || `Preview of ${file.name}`}
                        className="h-32 w-full rounded-lg bg-slate-100 object-contain"
                        src={url}
                      />
                      <p className="truncate text-xs text-slate-500">
                        {file.name} · {formatFileSize(file.size)}
                      </p>
                      <TextInput
                        label="Alt text"
                        maxLength={PRODUCT_IMAGE_LIMITS.maxAltTextLength}
                        onChange={(event) => {
                          const nextAltTexts = [...altTexts];
                          nextAltTexts[index] = event.target.value;
                          setAltTexts(nextAltTexts);
                        }}
                        value={altTexts[index] ?? ""}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {imagesQuery.data && images.length === 0 && (
            <EmptyState
              description="Upload one or more product images to create the gallery."
              title="No product images yet"
            />
          )}
          {images.length > 0 && (
            <section className="grid gap-3">
              <h3 className="font-semibold text-slate-950">
                Product gallery ({images.length})
              </h3>
              {images.map((image, index) => {
                const altText = altTextDrafts[image.id] ?? image.altText ?? "";
                const altTextChanged =
                  altText !== (image.altText ?? "");

                return (
                  <article
                    className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[6rem_minmax(0,1fr)]"
                    key={image.id}
                  >
                    <img
                      alt={image.altText ?? ""}
                      className="h-24 w-full rounded-lg bg-slate-100 object-cover sm:w-24"
                      decoding="async"
                      height={96}
                      loading="lazy"
                      src={image.imageUrl}
                      width={96}
                    />
                    <div className="grid min-w-0 gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            Image {index + 1}
                          </span>
                          {image.isPrimary && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                              <Star
                                aria-hidden="true"
                                className="size-3 fill-current"
                              />
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {canUpdate && (
                            <>
                              <button
                                aria-label={`Move image ${index + 1} up`}
                                className="flex size-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                                disabled={index === 0 || isMutating}
                                onClick={() => void moveImage(index, -1)}
                                type="button"
                              >
                                <ArrowUp
                                  aria-hidden="true"
                                  className="size-4"
                                />
                              </button>
                              <button
                                aria-label={`Move image ${index + 1} down`}
                                className="flex size-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                                disabled={
                                  index === images.length - 1 || isMutating
                                }
                                onClick={() => void moveImage(index, 1)}
                                type="button"
                              >
                                <ArrowDown
                                  aria-hidden="true"
                                  className="size-4"
                                />
                              </button>
                              {!image.isPrimary && (
                                <button
                                  aria-label={`Set image ${index + 1} as primary`}
                                  className="flex size-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-40"
                                  disabled={isMutating}
                                  onClick={() =>
                                    void setPrimaryImage(image.id)
                                  }
                                  type="button"
                                >
                                  <Star
                                    aria-hidden="true"
                                    className="size-4"
                                  />
                                </button>
                              )}
                            </>
                          )}
                          {canDelete && (
                            <button
                              aria-label={`Delete image ${index + 1}`}
                              className="flex size-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                              disabled={isMutating}
                              onClick={() =>
                                setImageToDelete((current) =>
                                  current === image.id ? null : image.id,
                                )
                              }
                              type="button"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      {canUpdate && (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                          <TextInput
                            label="Alt text"
                            maxLength={PRODUCT_IMAGE_LIMITS.maxAltTextLength}
                            onChange={(event) =>
                              setAltTextDrafts((drafts) => ({
                                ...drafts,
                                [image.id]: event.target.value,
                              }))
                            }
                            value={altText}
                          />
                          <Button
                            disabled={!altTextChanged || isMutating}
                            onClick={() =>
                              void saveAltText(image.id, image.altText)
                            }
                            size="sm"
                            variant="secondary"
                          >
                            <Check aria-hidden="true" className="size-4" />
                            Save
                          </Button>
                        </div>
                      )}
                      {imageToDelete === image.id && canDelete && (
                        <div
                          className="grid gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 sm:grid-cols-[1fr_auto]"
                          role="alert"
                        >
                          <p className="text-sm leading-5 text-rose-900">
                            Permanently remove this image from the gallery?
                            The backend also removes its Cloudinary asset when
                            no other image references it.
                          </p>
                          <div className="flex gap-2">
                            <Button
                              disabled={isMutating}
                              onClick={() => void deleteImage(image.id)}
                              size="sm"
                              variant="danger"
                            >
                              Delete
                            </Button>
                            <Button
                              disabled={isMutating}
                              onClick={() => setImageToDelete(null)}
                              size="sm"
                              variant="secondary"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {!canUpdate && !canDelete && (
            <p className="text-sm leading-5 text-slate-500">
              You have read-only access to product images.
            </p>
          )}
          <Toast
            message={toastMessage}
            onDismiss={() => setToastMessage(null)}
          />
        </div>
      )}
    </Modal>
  );
}
