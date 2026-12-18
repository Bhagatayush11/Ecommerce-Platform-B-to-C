import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { TextInput } from "../common/TextInput";
import {
  adminCategorySchema,
  type AdminCategoryFormValues,
} from "../../schemas/admin-category.schema";
import type {
  Category,
  CategoryWritePayload,
} from "../../types/catalog";
import { toApiError } from "../../utils/api-error";

interface AdminCategoryFormProps {
  category?: Category;
  categories: Category[];
  onCancel: () => void;
  onSave: (payload: CategoryWritePayload) => Promise<void>;
}

function getDefaultValues(category?: Category): AdminCategoryFormValues {
  return {
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    imageUrl: category?.imageUrl ?? "",
    parentId: category?.parentId ? String(category.parentId) : "",
    isActive: category?.isActive ?? true,
  };
}

export function AdminCategoryForm({
  categories,
  category,
  onCancel,
  onSave,
}: AdminCategoryFormProps) {
  const [apiError, setApiError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<AdminCategoryFormValues>({
    resolver: zodResolver(adminCategorySchema),
    defaultValues: getDefaultValues(category),
  });

  async function submit(values: AdminCategoryFormValues) {
    setApiError(null);
    try {
      await onSave({
        name: values.name,
        ...(values.slug ? { slug: values.slug } : {}),
        description: values.description || null,
        imageUrl: values.imageUrl || null,
        parentId: values.parentId ? Number(values.parentId) : null,
        isActive: values.isActive,
      });
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit(submit)}>
      {apiError && <ErrorMessage message={apiError} />}
      <TextInput
        autoComplete="off"
        error={errors.name?.message}
        label="Category name"
        {...register("name")}
      />
      <TextInput
        autoComplete="off"
        error={errors.slug?.message}
        hint="Leave blank to let the backend generate a slug."
        label="Slug"
        {...register("slug")}
      />
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="admin-category-parent"
        >
          Parent category
        </label>
        <select
          aria-invalid={errors.parentId ? true : undefined}
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="admin-category-parent"
          {...register("parentId")}
        >
          <option value="">No parent</option>
          {categories
            .filter((option) => option.id !== category?.id)
            .map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
                {!option.isActive ? " (inactive)" : ""}
              </option>
            ))}
        </select>
        {errors.parentId?.message && (
          <p className="text-sm text-rose-700">{errors.parentId.message}</p>
        )}
      </div>
      <TextInput
        error={errors.imageUrl?.message}
        hint="Enter a URL; image upload is not part of this phase."
        label="Image URL (optional)"
        type="url"
        {...register("imageUrl")}
      />
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="admin-category-description"
        >
          Description
        </label>
        <textarea
          className="min-h-28 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="admin-category-description"
          {...register("description")}
        />
        {errors.description?.message && (
          <p className="text-sm text-rose-700">
            {errors.description.message}
          </p>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-800">
        <input
          className="size-4 rounded border-slate-300 accent-emerald-900"
          type="checkbox"
          {...register("isActive")}
        />
        Category is active
      </label>
      <div className="flex flex-wrap gap-3">
        <Button loading={isSubmitting} type="submit">
          {category ? "Save category" : "Create category"}
        </Button>
        <Button onClick={onCancel} variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}
