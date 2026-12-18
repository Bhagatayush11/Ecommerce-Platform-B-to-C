import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { TextInput } from "../common/TextInput";
import { adminProductSchema, type AdminProductFormValues } from "../../schemas/admin-product.schema";
import type {
  Category,
  ProductListItem,
  ProductWritePayload,
} from "../../types/catalog";
import { toApiError } from "../../utils/api-error";

interface AdminProductFormProps {
  product?: ProductListItem;
  categories: Category[];
  onCancel: () => void;
  onSave: (payload: ProductWritePayload) => Promise<void>;
}

function getDefaultValues(product?: ProductListItem): AdminProductFormValues {
  return {
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    sku: product?.sku ?? "",
    description: product?.description ?? "",
    shortDescription: product?.shortDescription ?? "",
    brand: product?.brand ?? "",
    price: product?.price ?? "",
    compareAtPrice: product?.compareAtPrice ?? "",
    categoryId: product ? String(product.categoryId) : "",
    status: product?.status ?? "DRAFT",
    isFeatured: product?.isFeatured ?? false,
  };
}

export function AdminProductForm({
  categories,
  onCancel,
  onSave,
  product,
}: AdminProductFormProps) {
  const [apiError, setApiError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<AdminProductFormValues>({
    resolver: zodResolver(adminProductSchema),
    defaultValues: getDefaultValues(product),
  });

  async function submit(values: AdminProductFormValues) {
    setApiError(null);
    try {
      await onSave({
        name: values.name,
        ...(values.slug ? { slug: values.slug } : {}),
        sku: values.sku,
        description: values.description || null,
        shortDescription: values.shortDescription || null,
        brand: values.brand || null,
        price: values.price,
        compareAtPrice: values.compareAtPrice || null,
        categoryId: Number(values.categoryId),
        status: values.status,
        isFeatured: values.isFeatured,
      });
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  const currentCategoryIsInactive =
    product &&
    !categories.some((category) => category.id === product.categoryId);

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit(submit)}>
      {apiError && <ErrorMessage message={apiError} />}
      <TextInput
        autoComplete="off"
        error={errors.name?.message}
        label="Product name"
        {...register("name")}
      />
      <TextInput
        autoComplete="off"
        error={errors.slug?.message}
        hint="Leave blank to let the backend generate a slug."
        label="Slug"
        {...register("slug")}
      />
      <TextInput
        autoComplete="off"
        error={errors.sku?.message}
        label="SKU"
        {...register("sku")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          error={errors.price?.message}
          inputMode="decimal"
          label="Price (INR)"
          {...register("price")}
        />
        <TextInput
          error={errors.compareAtPrice?.message}
          inputMode="decimal"
          label="Compare-at price"
          {...register("compareAtPrice")}
        />
      </div>
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="admin-product-category"
        >
          Category
        </label>
        <select
          aria-invalid={errors.categoryId ? true : undefined}
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="admin-product-category"
          {...register("categoryId")}
        >
          <option value="">Choose a category</option>
          {currentCategoryIsInactive && (
            <option value={product.categoryId}>
              {product.category.name} (inactive; keep current assignment)
            </option>
          )}
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {errors.categoryId?.message && (
          <p className="text-sm text-rose-700">{errors.categoryId.message}</p>
        )}
        {currentCategoryIsInactive && (
          <p className="text-sm text-slate-500">
            Choose an active category to reassign this product. Keeping the
            current category will not send a category change.
          </p>
        )}
        {!product && categories.length === 0 && (
          <p className="text-sm text-rose-700">
            Create or activate a category before adding a product.
          </p>
        )}
      </div>
      <TextInput
        error={errors.brand?.message}
        label="Brand (optional)"
        {...register("brand")}
      />
      <TextInput
        error={errors.shortDescription?.message}
        label="Short description (optional)"
        {...register("shortDescription")}
      />
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="admin-product-description"
        >
          Description
        </label>
        <textarea
          className="min-h-28 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="admin-product-description"
          {...register("description")}
        />
        {errors.description?.message && (
          <p className="text-sm text-rose-700">
            {errors.description.message}
          </p>
        )}
      </div>
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="admin-product-status"
        >
          Status
        </label>
        <select
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="admin-product-status"
          {...register("status")}
        >
          <option value="DRAFT">Draft</option>
          <option value="ACTIVE">Active</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-800">
        <input
          className="size-4 rounded border-slate-300 accent-emerald-900"
          type="checkbox"
          {...register("isFeatured")}
        />
        Feature this product
      </label>
      <p className="text-sm leading-6 text-slate-500">
        Product image uploads and gallery management are handled separately in
        the image-management phase.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={!product && categories.length === 0}
          loading={isSubmitting}
          type="submit"
        >
          {product ? "Save product" : "Create product"}
        </Button>
        <Button onClick={onCancel} variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}
