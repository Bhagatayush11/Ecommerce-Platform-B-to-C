import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { Button } from "../common/Button";
import { EmptyState } from "../common/EmptyState";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";
import { Modal } from "../common/Modal";
import { Toast } from "../common/Toast";
import {
  useAdminAttributes,
  useAdminProductVariants,
} from "../../hooks/useVariants";
import { variantService } from "../../services/variant.service";
import type { ProductListItem } from "../../types/catalog";
import type {
  GeneratedCombination,
  ProductVariant,
  ProductVariantStatus,
} from "../../types/variant";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";

interface VariantManagerProps {
  product: ProductListItem | null;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
}

interface DraftCombination {
  combinationKey: string;
  label: string;
  attributeValueIds: string[];
  sku: string;
  price: string;
  compareAtPrice: string;
  initialStock: number;
}

function variantStatusBadge(variant: ProductVariant) {
  if (variant.status === "ARCHIVED") {
    return {
      label: "Archived",
      className: "bg-slate-100 text-slate-600",
    };
  }
  if (variant.status === "INACTIVE") {
    return {
      label: "Inactive",
      className: "bg-amber-50 text-amber-800",
    };
  }
  if ((variant.inventory?.availableStock ?? 0) <= 0) {
    return {
      label: "Out of stock",
      className: "bg-rose-50 text-rose-700",
    };
  }
  return {
    label: "Active",
    className: "bg-emerald-50 text-emerald-800",
  };
}

export function VariantManager({
  product,
  canUpdate,
  canDelete,
  onClose,
}: VariantManagerProps) {
  const queryClient = useQueryClient();
  const productId = product?.id;

  const attributesQuery = useAdminAttributes();
  const variantsQuery = useAdminProductVariants(productId);

  const [selectedValues, setSelectedValues] = useState<Record<string, string[]>>({});
  const [newAttrName, setNewAttrName] = useState("");
  const [newValueByAttr, setNewValueByAttr] = useState<Record<string, string>>({});
  const [newColorByAttr, setNewColorByAttr] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<DraftCombination[]>([]);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [editSku, setEditSku] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCompareAt, setEditCompareAt] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  async function invalidateAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "attributes"] }),
      queryClient.invalidateQueries({
        queryKey: ["admin", "products", productId, "variants"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["products", productId, "variants"],
      }),
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
    ]);
  }

  const createAttributeMutation = useMutation({
    mutationFn: (name: string) => variantService.createAttribute({ name }),
    onSuccess: async () => {
      setNewAttrName("");
      setActionError(null);
      setToastMessage("Attribute created.");
      await invalidateAll();
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  const addValueMutation = useMutation({
    mutationFn: ({
      attributeId,
      value,
      colorHex,
    }: {
      attributeId: string;
      value: string;
      colorHex: string | null;
    }) => variantService.addAttributeValue(attributeId, { value, colorHex }),
    onSuccess: async (_, vars) => {
      setNewValueByAttr((prev) => ({ ...prev, [vars.attributeId]: "" }));
      setNewColorByAttr((prev) => ({ ...prev, [vars.attributeId]: "" }));
      setActionError(null);
      setToastMessage("Attribute value added.");
      await invalidateAll();
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  const generateMutation = useMutation({
    mutationFn: () => {
      const attrs = Object.entries(selectedValues)
        .filter(([, valueIds]) => valueIds.length > 0)
        .map(([attributeId, valueIds]) => ({ attributeId, valueIds }));
      return variantService.generateCombinations(productId ?? "", {
        attributes: attrs,
      });
    },
    onSuccess: (generated: GeneratedCombination[]) => {
      const existingKeys = new Set(
        (variantsQuery.data?.variants ?? []).map((v) => v.combinationKey),
      );
      const nextDrafts = generated
        .filter((combo) => !existingKeys.has(combo.combinationKey))
        .map((combo) => ({
          combinationKey: combo.combinationKey,
          label: combo.label,
          attributeValueIds: combo.attributeValueIds,
          sku: combo.suggestedSku,
          price: product?.price ?? "0.00",
          compareAtPrice: product?.compareAtPrice ?? "",
          initialStock: 0,
        }));
      setDrafts(nextDrafts);
      setActionError(null);
      if (nextDrafts.length === 0) {
        setToastMessage("All generated combinations already exist.");
      }
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  const saveDraftsMutation = useMutation({
    mutationFn: () =>
      variantService.createVariants(
        productId ?? "",
        drafts.map((d, index) => ({
          sku: d.sku.trim(),
          price: d.price.trim(),
          compareAtPrice: d.compareAtPrice.trim() || null,
          attributeValueIds: d.attributeValueIds,
          initialStock: d.initialStock,
          status: "ACTIVE",
          isDefault:
            (variantsQuery.data?.variants.length ?? 0) === 0 && index === 0,
        })),
      ),
    onSuccess: async () => {
      setDrafts([]);
      setSelectedValues({});
      setActionError(null);
      setToastMessage("Variants created successfully.");
      await invalidateAll();
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  const updateVariantMutation = useMutation({
    mutationFn: () =>
      variantService.updateVariant(editingVariant?.id ?? "", {
        sku: editSku.trim(),
        price: editPrice.trim(),
        compareAtPrice: editCompareAt.trim() || null,
      }),
    onSuccess: async () => {
      setEditingVariant(null);
      setActionError(null);
      setToastMessage("Variant updated.");
      await invalidateAll();
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      variantId,
      status,
    }: {
      variantId: string;
      status: ProductVariantStatus;
    }) => variantService.updateVariantStatus(variantId, status),
    onSuccess: async () => {
      setActionError(null);
      setToastMessage("Variant status updated.");
      await invalidateAll();
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (variantId: string) => variantService.deleteVariant(variantId),
    onSuccess: async (res) => {
      setActionError(null);
      setToastMessage(res.archived ? "Variant archived." : "Variant deleted.");
      await invalidateAll();
    },
    onError: (err) => setActionError(toApiError(err).message),
  });

  function toggleAttributeValue(attributeId: string, valueId: string) {
    setSelectedValues((prev) => {
      const current = prev[attributeId] ?? [];
      const next = current.includes(valueId)
        ? current.filter((id) => id !== valueId)
        : [...current, valueId];
      return { ...prev, [attributeId]: next };
    });
  }

  function startEdit(variant: ProductVariant) {
    setEditingVariant(variant);
    setEditSku(variant.sku);
    setEditPrice(variant.price);
    setEditCompareAt(variant.compareAtPrice ?? "");
    setActionError(null);
  }

  const attributes = attributesQuery.data ?? [];
  const variants = variantsQuery.data?.variants ?? [];
  const hasSelectedAnyValue = Object.values(selectedValues).some(
    (ids) => ids.length > 0,
  );

  return (
    <>
      <Modal
        onClose={onClose}
        open={Boolean(product)}
        title={product ? `Manage variants · ${product.name}` : "Manage variants"}
      >
        <div className="grid max-h-[75vh] gap-6 overflow-y-auto pr-1">
          {actionError && <ErrorMessage message={actionError} />}

          {/* Existing variants table */}
          <section className="grid gap-3">
            <div className="flex items-center gap-2">
              <Layers aria-hidden="true" className="size-4 text-emerald-800" />
              <h3 className="text-sm font-semibold text-slate-950">
                Existing variants ({variants.length})
              </h3>
            </div>

            {variantsQuery.isPending && (
              <LoadingState label="Loading product variants" />
            )}
            {variantsQuery.data && variants.length === 0 && (
              <EmptyState
                description="Select attribute values below and generate combinations to create variants."
                title="No variants yet"
              />
            )}
            {variants.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[40rem] border-collapse text-left text-xs">
                  <thead className="bg-slate-50 font-semibold tracking-wide text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Variant</th>
                      <th className="px-3 py-2.5">SKU</th>
                      <th className="px-3 py-2.5">Price</th>
                      <th className="px-3 py-2.5 text-right">Stock</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {variants.map((variant) => {
                      const badge = variantStatusBadge(variant);
                      const imageUrl = variant.images[0]?.imageUrl;
                      return (
                        <tr key={variant.id}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              {imageUrl ? (
                                <img
                                  alt=""
                                  className="size-9 rounded-lg object-cover"
                                  src={imageUrl}
                                />
                              ) : (
                                <span className="flex size-9 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                                  <ImageIcon aria-hidden="true" className="size-4" />
                                </span>
                              )}
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {variant.label || variant.sku}
                                </p>
                                {variant.isDefault && (
                                  <span className="text-[10px] font-medium text-emerald-700">
                                    Default
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700">
                            {variant.sku}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {formatPrice(variant.price)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                            {variant.inventory?.availableStock ?? 0}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-1">
                              {canUpdate && (
                                <>
                                  <button
                                    aria-label={`Edit ${variant.sku}`}
                                    className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-emerald-900"
                                    onClick={() => startEdit(variant)}
                                    type="button"
                                  >
                                    <Pencil className="size-3.5" />
                                  </button>
                                  <button
                                    className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
                                    onClick={() =>
                                      statusMutation.mutate({
                                        variantId: variant.id,
                                        status:
                                          variant.status === "ACTIVE"
                                            ? "INACTIVE"
                                            : "ACTIVE",
                                      })
                                    }
                                    type="button"
                                  >
                                    {variant.status === "ACTIVE"
                                      ? "Deactivate"
                                      : "Activate"}
                                  </button>
                                </>
                              )}
                              {canDelete && variant.status !== "ARCHIVED" && (
                                <button
                                  aria-label={`Delete ${variant.sku}`}
                                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() =>
                                    deleteMutation.mutate(variant.id)
                                  }
                                  type="button"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Inline Edit Variant */}
          {editingVariant && (
            <section className="grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Edit variant · {editingVariant.label}
                </h4>
                <button
                  onClick={() => setEditingVariant(null)}
                  type="button"
                >
                  <X className="size-4 text-slate-500" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  SKU
                  <input
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    onChange={(e) => setEditSku(e.target.value)}
                    value={editSku}
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Price (INR)
                  <input
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    onChange={(e) => setEditPrice(e.target.value)}
                    value={editPrice}
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Compare-at price
                  <input
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    onChange={(e) => setEditCompareAt(e.target.value)}
                    placeholder="Optional"
                    value={editCompareAt}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <Button
                  loading={updateVariantMutation.isPending}
                  onClick={() => updateVariantMutation.mutate()}
                  size="sm"
                >
                  Save changes
                </Button>
                <Button
                  onClick={() => setEditingVariant(null)}
                  size="sm"
                  variant="secondary"
                >
                  Cancel
                </Button>
              </div>
            </section>
          )}

          {/* Attribute selector & combination generator */}
          {canUpdate && (
            <section className="grid gap-4 rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-950">
                  Attributes & combination generator
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-emerald-700"
                    onChange={(e) => setNewAttrName(e.target.value)}
                    placeholder="New attribute (e.g. Colour)"
                    value={newAttrName}
                  />
                  <Button
                    disabled={!newAttrName.trim()}
                    loading={createAttributeMutation.isPending}
                    onClick={() =>
                      createAttributeMutation.mutate(newAttrName.trim())
                    }
                    size="sm"
                    variant="secondary"
                  >
                    <Plus className="size-3.5" />
                    Add
                  </Button>
                </div>
              </div>

              {attributesQuery.isPending && (
                <LoadingState label="Loading attributes" />
              )}

              <div className="grid gap-3">
                {attributes.map((attr) => {
                  const chosen = selectedValues[attr.id] ?? [];
                  return (
                    <div
                      className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                      key={attr.id}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          {attr.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            className="h-8 w-28 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                            onChange={(e) =>
                              setNewValueByAttr((prev) => ({
                                ...prev,
                                [attr.id]: e.target.value,
                              }))
                            }
                            placeholder="Add value"
                            value={newValueByAttr[attr.id] ?? ""}
                          />
                          <input
                            aria-label={`Optional colour hex for ${attr.name}`}
                            className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                            onChange={(e) =>
                              setNewColorByAttr((prev) => ({
                                ...prev,
                                [attr.id]: e.target.value,
                              }))
                            }
                            placeholder="#10B981"
                            value={newColorByAttr[attr.id] ?? ""}
                          />
                          <Button
                            disabled={!(newValueByAttr[attr.id] ?? "").trim()}
                            loading={addValueMutation.isPending}
                            onClick={() =>
                              addValueMutation.mutate({
                                attributeId: attr.id,
                                value: (newValueByAttr[attr.id] ?? "").trim(),
                                colorHex:
                                  (newColorByAttr[attr.id] ?? "").trim() ||
                                  null,
                              })
                            }
                            size="sm"
                            variant="secondary"
                          >
                            +
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {attr.values.map((val) => {
                          const isSelected = chosen.includes(val.id);
                          return (
                            <button
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                                isSelected
                                  ? "border-emerald-800 bg-emerald-900 text-white"
                                  : "border-slate-300 bg-white text-slate-700 hover:border-emerald-700"
                              }`}
                              key={val.id}
                              onClick={() =>
                                toggleAttributeValue(attr.id, val.id)
                              }
                              type="button"
                            >
                              {val.colorHex && (
                                <span
                                  className="size-3 rounded-full border border-black/15"
                                  style={{ backgroundColor: val.colorHex }}
                                />
                              )}
                              {val.value}
                            </button>
                          );
                        })}
                        {attr.values.length === 0 && (
                          <span className="text-xs text-slate-400">
                            No values yet.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <Button
                  disabled={!hasSelectedAnyValue}
                  loading={generateMutation.isPending}
                  onClick={() => generateMutation.mutate()}
                  size="sm"
                >
                  <Sparkles className="size-3.5" />
                  Generate combinations
                </Button>
              </div>

              {/* Draft combinations review */}
              {drafts.length > 0 && (
                <div className="grid gap-3 border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-900 uppercase">
                      Review combinations ({drafts.length})
                    </h4>
                    <Button
                      loading={saveDraftsMutation.isPending}
                      onClick={() => saveDraftsMutation.mutate()}
                      size="sm"
                    >
                      Save {drafts.length} variant
                      {drafts.length === 1 ? "" : "s"}
                    </Button>
                  </div>
                  <div className="grid gap-2">
                    {drafts.map((draft, idx) => (
                      <div
                        className="grid items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-[minmax(0,1fr)_8rem_6rem_6rem_5rem_auto]"
                        key={draft.combinationKey}
                      >
                        <span className="text-xs font-semibold text-slate-900">
                          {draft.label}
                        </span>
                        <input
                          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-mono"
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, sku: e.target.value } : d,
                              ),
                            )
                          }
                          placeholder="SKU"
                          value={draft.sku}
                        />
                        <input
                          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, price: e.target.value } : d,
                              ),
                            )
                          }
                          placeholder="Price"
                          value={draft.price}
                        />
                        <input
                          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx
                                  ? { ...d, compareAtPrice: e.target.value }
                                  : d,
                              ),
                            )
                          }
                          placeholder="MRP"
                          value={draft.compareAtPrice}
                        />
                        <input
                          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                          min={0}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx
                                  ? {
                                      ...d,
                                      initialStock: Math.max(
                                        0,
                                        Number(e.target.value) || 0,
                                      ),
                                    }
                                  : d,
                              ),
                            )
                          }
                          placeholder="Stock"
                          type="number"
                          value={draft.initialStock}
                        />
                        <button
                          aria-label={`Remove ${draft.label}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() =>
                            setDrafts((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          type="button"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </Modal>
      <Toast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </>
  );
}
