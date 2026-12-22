import { useEffect, useState, type FormEvent } from "react";
import {
  addStockFormSchema,
  adjustStockFormSchema,
  removeStockFormSchema,
} from "../../schemas/inventory.schema";
import type {
  AddStockPayload,
  AdjustStockPayload,
  InventoryItem,
  RemoveStockPayload,
} from "../../types/inventory";
import { Button } from "../common/Button";
import { Modal } from "../common/Modal";
import { TextInput } from "../common/TextInput";

export type StockActionMode = "add" | "remove" | "adjust";

interface StockAdjustmentModalProps {
  open: boolean;
  item: InventoryItem | null;
  canUpdate: boolean;
  canAdjust: boolean;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onAddStock: (productId: string, payload: AddStockPayload) => Promise<void>;
  onRemoveStock: (
    productId: string,
    payload: RemoveStockPayload,
  ) => Promise<void>;
  onAdjustStock: (
    productId: string,
    payload: AdjustStockPayload,
  ) => Promise<void>;
}

export function StockAdjustmentModal({
  canAdjust,
  canUpdate,
  isSubmitting,
  item,
  onAddStock,
  onAdjustStock,
  onClose,
  onRemoveStock,
  open,
  serverError,
}: StockAdjustmentModalProps) {
  const defaultMode: StockActionMode = canUpdate ? "add" : "adjust";
  const [mode, setMode] = useState<StockActionMode>(defaultMode);
  const [quantityValue, setQuantityValue] = useState("");
  const [reason, setReason] = useState("");
  const [thresholdValue, setThresholdValue] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setMode(canUpdate ? "add" : "adjust");
    setQuantityValue("");
    setReason("");
    setThresholdValue(item ? String(item.lowStockThreshold) : "");
    setFieldErrors({});
  }, [canUpdate, item, open]);

  if (!item) return null;

  const modes: Array<{ key: StockActionMode; label: string; enabled: boolean }> =
    [
      { key: "add", label: "Add stock", enabled: canUpdate },
      { key: "remove", label: "Remove stock", enabled: canUpdate },
      { key: "adjust", label: "Adjust stock", enabled: canAdjust },
    ];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item || isSubmitting) return;
    setFieldErrors({});

    const parsedNumber = Number(quantityValue);
    const parsedThreshold =
      thresholdValue.trim() === "" ? undefined : Number(thresholdValue);

    if (mode === "add") {
      const parsed = addStockFormSchema.safeParse({
        quantity: parsedNumber,
        reason: reason.trim() === "" ? undefined : reason,
        lowStockThreshold: parsedThreshold,
      });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "form");
          nextErrors[key] = issue.message;
        }
        setFieldErrors(nextErrors);
        return;
      }
      await onAddStock(item.productId, {
        quantity: parsed.data.quantity,
        ...(parsed.data.reason !== undefined
          ? { reason: parsed.data.reason }
          : {}),
        ...(parsed.data.lowStockThreshold !== undefined
          ? { lowStockThreshold: parsed.data.lowStockThreshold }
          : {}),
      });
      return;
    }

    if (mode === "remove") {
      const parsed = removeStockFormSchema.safeParse({
        quantity: parsedNumber,
        reason,
      });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "form");
          nextErrors[key] = issue.message;
        }
        setFieldErrors(nextErrors);
        return;
      }
      if (parsed.data.quantity > item.availableStock) {
        setFieldErrors({
          quantity: `Cannot remove more than available stock (${item.availableStock}).`,
        });
        return;
      }
      await onRemoveStock(item.productId, parsed.data);
      return;
    }

    const parsed = adjustStockFormSchema.safeParse({
      adjustment: parsedNumber,
      reason,
      lowStockThreshold: parsedThreshold,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }
    if (item.availableStock + parsed.data.adjustment < 0) {
      setFieldErrors({
        adjustment: `Adjustment cannot make available stock negative (current: ${item.availableStock}).`,
      });
      return;
    }
    await onAdjustStock(item.productId, {
      adjustment: parsed.data.adjustment,
      reason: parsed.data.reason,
      ...(parsed.data.lowStockThreshold !== undefined
        ? { lowStockThreshold: parsed.data.lowStockThreshold }
        : {}),
    });
  }

  return (
    <Modal
      onClose={onClose}
      open={open}
      title={`Manage stock — ${item.product.name}`}
    >
      <div className="mb-5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
        <div>
          <p className="text-slate-500">Total</p>
          <p className="mt-1 text-base font-semibold text-slate-950">
            {item.totalStock}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Reserved</p>
          <p className="mt-1 text-base font-semibold text-slate-950">
            {item.reservedStock}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Available</p>
          <p className="mt-1 text-base font-semibold text-emerald-900">
            {item.availableStock}
          </p>
        </div>
      </div>

      <div
        className="mb-5 flex gap-1.5 rounded-xl bg-slate-100 p-1"
        role="tablist"
      >
        {modes
          .filter((entry) => entry.enabled)
          .map((entry) => (
            <button
              aria-selected={mode === entry.key}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === entry.key
                  ? "bg-white text-emerald-950 shadow-sm"
                  : "text-slate-600 hover:text-slate-950"
              }`}
              key={entry.key}
              onClick={() => {
                setMode(entry.key);
                setFieldErrors({});
              }}
              role="tab"
              type="button"
            >
              {entry.label}
            </button>
          ))}
      </div>

      <form className="grid gap-4" onSubmit={(e) => void handleSubmit(e)}>
        <TextInput
          error={
            mode === "adjust" ? fieldErrors.adjustment : fieldErrors.quantity
          }
          hint={
            mode === "adjust"
              ? "Use a positive number to increase or a negative number to decrease stock."
              : mode === "remove"
                ? `Maximum removable: ${item.availableStock}`
                : "Whole number greater than 0."
          }
          label={mode === "adjust" ? "Adjustment delta" : "Quantity"}
          onChange={(event) => setQuantityValue(event.target.value)}
          placeholder={mode === "adjust" ? "e.g. -5 or 10" : "e.g. 20"}
          required
          step={1}
          type="number"
          value={quantityValue}
        />

        <TextInput
          error={fieldErrors.reason}
          hint={
            mode === "add"
              ? "Optional note recorded in transaction history."
              : "Required for audit history."
          }
          label="Reason"
          onChange={(event) => setReason(event.target.value)}
          placeholder={
            mode === "add"
              ? "e.g. Warehouse restock"
              : mode === "remove"
                ? "e.g. Damaged units"
                : "e.g. Physical audit recount"
          }
          required={mode !== "add"}
          type="text"
          value={reason}
        />

        {(mode === "add" || mode === "adjust") && (
          <TextInput
            error={fieldErrors.lowStockThreshold}
            hint="Optional. Products at or below this threshold are marked Low stock."
            label="Low-stock threshold"
            min={0}
            onChange={(event) => setThresholdValue(event.target.value)}
            step={1}
            type="number"
            value={thresholdValue}
          />
        )}

        {serverError && (
          <p
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            role="alert"
          >
            {serverError}
          </p>
        )}

        <div className="mt-2 flex items-center justify-end gap-2">
          <Button
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
            variant="secondary"
          >
            Cancel
          </Button>
          <Button loading={isSubmitting} type="submit" variant="primary">
            {mode === "add"
              ? "Add stock"
              : mode === "remove"
                ? "Remove stock"
                : "Save adjustment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
