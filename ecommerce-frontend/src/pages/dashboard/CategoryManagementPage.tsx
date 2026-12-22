import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, Tags, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AdminCategoryForm } from "../../components/forms/AdminCategoryForm";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import { categoryService } from "../../services/category.service";
import type {
  Category,
  CategoryUpdatePayload,
  CategoryWritePayload,
} from "../../types/catalog";
import { toApiError } from "../../utils/api-error";

const PAGE_SIZE = 20;

export function CategoryManagementPage() {
  const queryClient = useQueryClient();
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const params = {
    page,
    limit: PAGE_SIZE,
    sortBy: "name" as const,
    sortOrder: "asc" as const,
    ...(search ? { search } : {}),
  };
  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories", "list", params],
    queryFn: () => categoryService.list(params),
  });
  const parentCategoriesQuery = useQuery({
    queryKey: ["admin", "categories", "parent-options"],
    queryFn: () =>
      categoryService.list({
        page: 1,
        limit: 100,
        sortBy: "name",
        sortOrder: "asc",
      }),
    enabled: isFormOpen,
  });
  const saveMutation = useMutation({
    mutationFn: async ({
      category,
      payload,
    }: {
      category: Category | null;
      payload: CategoryWritePayload;
    }) => {
      if (!category) return categoryService.create(payload);
      const updatePayload: CategoryUpdatePayload = { ...payload };
      if (payload.parentId === category.parentId) {
        delete updatePayload.parentId;
      }
      return categoryService.update(category.id, updatePayload);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "categories"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "dashboard", "categories"],
        }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => categoryService.delete(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "categories"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "dashboard", "categories"],
        }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
    },
  });

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  }

  async function saveCategory(payload: CategoryWritePayload) {
    await saveMutation.mutateAsync({ category: editingCategory, payload });
    setIsFormOpen(false);
    setEditingCategory(null);
    setToastMessage(
      editingCategory ? "Category updated." : "Category created.",
    );
  }

  async function deleteCategory() {
    if (!categoryToDelete) return;
    try {
      await deleteMutation.mutateAsync(categoryToDelete.id);
      setCategoryToDelete(null);
      setToastMessage("Category permanently deleted.");
    } catch {
      // The mutation error is rendered in the confirmation dialog.
    }
  }

  const categories = categoriesQuery.data?.data ?? [];
  const totalPages = categoriesQuery.data?.pagination.totalPages ?? 1;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
            Categories
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Organize active and inactive categories and their parent
            relationships.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingCategory(null);
            setIsFormOpen(true);
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          Add category
        </Button>
      </header>

      <form
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
        onSubmit={applySearch}
      >
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-slate-800">
            Search categories
          </span>
          <span className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Category name"
              value={searchDraft}
            />
          </span>
        </label>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {categoriesQuery.isPending && (
        <LoadingState label="Loading categories" />
      )}
      {categoriesQuery.error && (
        <ErrorMessage
          message={toApiError(categoriesQuery.error).message}
          onRetry={() => void categoriesQuery.refetch()}
        />
      )}
      {categoriesQuery.data && categories.length === 0 && (
        <EmptyState
          description="Create a category or adjust the search above."
          title="No categories found"
        />
      )}
      {categoriesQuery.data && categories.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3" scope="col">Category</th>
                  <th className="px-4 py-3" scope="col">Parent</th>
                  <th className="px-4 py-3" scope="col">Status</th>
                  <th className="px-4 py-3 text-right" scope="col">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((category) => (
                  <tr className="align-middle" key={category.id}>
                    <td className="px-4 py-3">
                      <div className="flex min-w-56 items-center gap-3">
                        {category.imageUrl ? (
                          <img
                            alt=""
                            className="size-11 rounded-xl bg-slate-100 object-cover"
                            height={44}
                            src={category.imageUrl}
                            width={44}
                          />
                        ) : (
                          <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900">
                            <Tags aria-hidden="true" className="size-5" />
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-950">
                            {category.name}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            /{category.slug}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {category.parentId
                        ? `Category #${category.parentId}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          category.isActive
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {category.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          aria-label={`Edit ${category.name}`}
                          className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                          onClick={() => {
                            setEditingCategory(category);
                            setIsFormOpen(true);
                          }}
                          type="button"
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </button>
                        <button
                          aria-label={`Permanently delete ${category.name}`}
                          className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                          onClick={() => {
                            deleteMutation.reset();
                            setCategoryToDelete(category);
                          }}
                          type="button"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {categoriesQuery.data.pagination.total} categor
              {categoriesQuery.data.pagination.total === 1 ? "y" : "ies"}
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
          setEditingCategory(null);
        }}
        open={isFormOpen}
        title={editingCategory ? "Edit category" : "Create category"}
      >
        {isFormOpen && (
          <>
            {parentCategoriesQuery.isPending && !parentCategoriesQuery.data && (
              <LoadingState label="Loading parent-category options" />
            )}
            {parentCategoriesQuery.error && (
              <ErrorMessage
                message={`Could not load parent-category options: ${toApiError(parentCategoriesQuery.error).message}`}
                onRetry={() => void parentCategoriesQuery.refetch()}
              />
            )}
            {parentCategoriesQuery.data && (
              <AdminCategoryForm
                categories={parentCategoriesQuery.data.data}
                key={editingCategory?.id ?? "new-category"}
                onCancel={() => {
                  setIsFormOpen(false);
                  setEditingCategory(null);
                }}
                onSave={saveCategory}
                {...(editingCategory ? { category: editingCategory } : {})}
              />
            )}
          </>
        )}
      </Modal>
      <Modal
        onClose={() => {
          setCategoryToDelete(null);
          deleteMutation.reset();
        }}
        open={Boolean(categoryToDelete)}
        title="Permanently delete category?"
      >
        <div className="grid gap-5">
          <p className="text-sm leading-6 text-slate-600">
            <strong className="text-slate-900">
              {categoryToDelete?.name}
            </strong>{" "}
            will be permanently deleted. The backend rejects deletion while
            products or child categories still reference it.
          </p>
          {deleteMutation.error && (
            <ErrorMessage
              message={toApiError(deleteMutation.error).message}
            />
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              loading={deleteMutation.isPending}
              onClick={() => void deleteCategory()}
              variant="danger"
            >
              Delete permanently
            </Button>
            <Button
              onClick={() => setCategoryToDelete(null)}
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
    </div>
  );
}
