import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Image as ImageIcon,
  Images,
  Layers,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { AdminProductForm } from "../../components/forms/AdminProductForm";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import { ProductImageManager } from "../../components/products/ProductImageManager";
import { VariantManager } from "../../components/products/VariantManager";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import { categoryService } from "../../services/category.service";
import { productService } from "../../services/product.service";
import { useAuthStore } from "../../store/auth.store";
import type {
  ProductListItem,
  ProductListParams,
  ProductStatus,
  ProductUpdatePayload,
  ProductWritePayload,
} from "../../types/catalog";
import { toApiError } from "../../utils/api-error";

const PAGE_SIZE = 12;

function formatPrice(price: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(price));
}

function statusClassName(status: ProductStatus) {
  if (status === "ACTIVE") return "bg-emerald-50 text-emerald-800";
  if (status === "ARCHIVED") return "bg-slate-100 text-slate-600";
  return "bg-amber-50 text-amber-800";
}

export function ProductManagementPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );
  const canCreate = permissions.has(ADMIN_PERMISSIONS.PRODUCTS_CREATE);
  const canUpdate = permissions.has(ADMIN_PERMISSIONS.PRODUCTS_UPDATE);
  const canArchive = permissions.has(ADMIN_PERMISSIONS.PRODUCTS_DELETE);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<ProductListItem | null>(null);
  const [productToArchive, setProductToArchive] =
    useState<ProductListItem | null>(null);
  const [imageProduct, setImageProduct] = useState<ProductListItem | null>(
    null,
  );
  const [variantProduct, setVariantProduct] = useState<ProductListItem | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const params: ProductListParams = {
    page,
    limit: PAGE_SIZE,
    sortBy: "createdAt",
    sortOrder: "desc",
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  };
  const productsQuery = useQuery({
    queryKey: ["admin", "products", "list", params],
    queryFn: () => productService.list(params),
  });
  const categoriesQuery = useQuery({
    queryKey: ["admin", "products", "categories"],
    queryFn: () =>
      categoryService.list({
        page: 1,
        limit: 100,
        isActive: true,
        sortBy: "name",
        sortOrder: "asc",
      }),
    enabled: isFormOpen && (canCreate || canUpdate),
  });
  const saveMutation = useMutation({
    mutationFn: async ({
      product,
      payload,
    }: {
      product: ProductListItem | null;
      payload: ProductWritePayload;
    }) => {
      if (!product) return productService.create(payload);
      const updatePayload: ProductUpdatePayload = { ...payload };
      if (payload.categoryId === product.categoryId) {
        delete updatePayload.categoryId;
      }
      return productService.update(product.id, updatePayload);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "dashboard", "products"],
        }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
    },
  });
  const archiveMutation = useMutation({
    mutationFn: (id: string) => productService.archive(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "dashboard", "products"],
        }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
    },
  });

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  }

  async function saveProduct(payload: ProductWritePayload) {
    await saveMutation.mutateAsync({ product: editingProduct, payload });
    setIsFormOpen(false);
    setEditingProduct(null);
    setToastMessage(editingProduct ? "Product updated." : "Product created.");
  }

  async function archiveProduct() {
    if (!productToArchive) return;
    try {
      await archiveMutation.mutateAsync(productToArchive.id);
      setProductToArchive(null);
      setToastMessage("Product archived.");
    } catch {
      // The mutation error is rendered in the confirmation dialog.
    }
  }

  const products = productsQuery.data?.data ?? [];
  const totalPages = productsQuery.data?.pagination.totalPages ?? 1;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
            Products
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Manage product details, publication status, and image galleries.
          </p>
        </div>
        {canCreate && (
          <Button
            onClick={() => {
              setEditingProduct(null);
              setIsFormOpen(true);
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add product
          </Button>
        )}
      </header>

      <form
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end"
        onSubmit={applyFilters}
      >
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-slate-800">
            Search products
          </span>
          <span className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Name, SKU, or brand"
              value={searchDraft}
            />
          </span>
        </label>
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-slate-800">Status</span>
          <select
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
            onChange={(event) => {
              setStatus(event.target.value as ProductStatus | "");
              setPage(1);
            }}
            value={status}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Apply search
        </Button>
      </form>

      {productsQuery.isPending && (
        <LoadingState label="Loading products" />
      )}
      {productsQuery.error && (
        <ErrorMessage
          message={toApiError(productsQuery.error).message}
          onRetry={() => void productsQuery.refetch()}
        />
      )}
      {productsQuery.data && products.length === 0 && (
        <EmptyState
          description="Try a different search or status, or create a product if your permissions allow it."
          title="No products found"
        />
      )}
      {productsQuery.data && products.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3" scope="col">Product</th>
                  <th className="px-4 py-3" scope="col">Category</th>
                  <th className="px-4 py-3" scope="col">Price</th>
                  <th className="px-4 py-3" scope="col">Status</th>
                  <th className="px-4 py-3" scope="col">Featured</th>
                  <th className="px-4 py-3 text-right" scope="col">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((product) => (
                  <tr className="align-middle" key={product.id}>
                    <td className="px-4 py-3">
                      <div className="flex min-w-56 items-center gap-3">
                        {product.primaryImage ? (
                          <img
                            alt=""
                            className="size-12 rounded-xl bg-slate-100 object-cover"
                            decoding="async"
                            height={48}
                            loading="lazy"
                            src={product.primaryImage.imageUrl}
                            width={48}
                          />
                        ) : (
                          <span className="flex size-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                            <ImageIcon aria-hidden="true" className="size-5" />
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-950">
                            {product.name}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            SKU {product.sku}
                            {product.brand ? ` · ${product.brand}` : ""}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {product.category.name}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {formatPrice(product.price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClassName(product.status)}`}
                      >
                        {product.status.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {product.isFeatured ? "Yes" : "No"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          aria-label={`Manage variants for ${product.name}`}
                          className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                          onClick={() => setVariantProduct(product)}
                          type="button"
                        >
                          <Layers aria-hidden="true" className="size-4" />
                        </button>
                        <button
                          aria-label={`Manage images for ${product.name}`}
                          className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                          onClick={() => setImageProduct(product)}
                          type="button"
                        >
                          <Images aria-hidden="true" className="size-4" />
                        </button>
                        {canUpdate && (
                          <button
                            aria-label={`Edit ${product.name}`}
                            className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                            onClick={() => {
                              setEditingProduct(product);
                              setIsFormOpen(true);
                            }}
                            type="button"
                          >
                            <Pencil aria-hidden="true" className="size-4" />
                          </button>
                        )}
                        {canArchive && product.status !== "ARCHIVED" && (
                          <button
                            aria-label={`Archive ${product.name}`}
                            className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                            onClick={() => {
                              archiveMutation.reset();
                              setProductToArchive(product);
                            }}
                            type="button"
                          >
                            <Archive aria-hidden="true" className="size-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {productsQuery.data.pagination.total} product
              {productsQuery.data.pagination.total === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-2">
              <Button
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                size="sm"
                variant="secondary"
              >
                Previous
              </Button>
              <span className="min-w-24 text-center">
                Page {page} of {totalPages}
              </span>
              <Button
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                size="sm"
                variant="secondary"
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      )}

      <Modal
        onClose={() => {
          setIsFormOpen(false);
          setEditingProduct(null);
        }}
        open={isFormOpen}
        title={editingProduct ? "Edit product" : "Create product"}
      >
        {isFormOpen && (
          <>
            {categoriesQuery.isPending && !categoriesQuery.data && (
              <LoadingState label="Loading product form categories" />
            )}
            {categoriesQuery.error && (
              <ErrorMessage
                message={`Could not load active categories for product forms: ${toApiError(categoriesQuery.error).message}`}
                onRetry={() => void categoriesQuery.refetch()}
              />
            )}
            {categoriesQuery.data && (
              <AdminProductForm
                categories={categoriesQuery.data.data}
                key={editingProduct?.id ?? "new-product"}
                onCancel={() => {
                  setIsFormOpen(false);
                  setEditingProduct(null);
                }}
                onSave={saveProduct}
                {...(editingProduct ? { product: editingProduct } : {})}
              />
            )}
          </>
        )}
      </Modal>
      <Modal
        onClose={() => {
          setProductToArchive(null);
          archiveMutation.reset();
        }}
        open={Boolean(productToArchive)}
        title="Archive product?"
      >
        <div className="grid gap-5">
          <p className="text-sm leading-6 text-slate-600">
            <strong className="text-slate-900">
              {productToArchive?.name}
            </strong>{" "}
            will be marked as archived and removed from the customer catalog.
            The backend keeps the product record; this action does not
            permanently delete it.
          </p>
          {archiveMutation.error && (
            <ErrorMessage message={toApiError(archiveMutation.error).message} />
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              loading={archiveMutation.isPending}
              onClick={() => void archiveProduct()}
              variant="danger"
            >
              Archive product
            </Button>
            <Button
              onClick={() => setProductToArchive(null)}
              variant="secondary"
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
      <Toast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
      <ProductImageManager
        canDelete={canArchive}
        canUpdate={canUpdate}
        key={imageProduct?.id ?? "no-product-image-manager"}
        onClose={() => setImageProduct(null)}
        product={imageProduct}
      />
      <VariantManager
        canDelete={canArchive}
        canUpdate={canUpdate}
        key={variantProduct?.id ?? "no-variant-manager"}
        onClose={() => setVariantProduct(null)}
        product={variantProduct}
      />
    </div>
  );
}
