import { useState } from "react";
import { ORDER_CONSTANTS } from "../../constants/orders.constants";
import { cancelOrderSchema } from "../../schemas/orders.schema";
import type { PaymentStatus } from "../../types/orders";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { Modal } from "../common/Modal";

interface CancelOrderModalProps {
  open: boolean;
  orderNumber: string;
  paymentStatus: PaymentStatus;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
}

export function CancelOrderModal({
  open,
  orderNumber,
  paymentStatus,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: CancelOrderModalProps) {
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleClose() {
    if (isSubmitting) return;
    setReason("");
    setValidationError(null);
    onClose();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setValidationError(null);

    const candidate = reason.trim() ? { reason: reason.trim() } : {};
    const parsed = cancelOrderSchema.safeParse(candidate);
    if (!parsed.success) {
      setValidationError(
        parsed.error.issues[0]?.message ?? "Please enter a valid reason.",
      );
      return;
    }

    onConfirm(parsed.data.reason);
  }

  return (
    <Modal
      onClose={handleClose}
      open={open}
      title={`Cancel order #${orderNumber}`}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <p className="text-sm leading-6 text-slate-600">
          Are you sure you want to cancel this order? Reserved stock will be
          released once cancellation is confirmed.
        </p>

        {paymentStatus === "PAID" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            This order currently shows payment status <strong>PAID</strong>.
            Cancelling the order does not automatically confirm a refund. Refund
            processing is tracked separately by the payment status.
          </div>
        )}

        <div>
          <label
            className="block text-sm font-semibold text-slate-900"
            htmlFor="cancel-order-reason"
          >
            Reason{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="cancel-order-reason"
            maxLength={ORDER_CONSTANTS.CANCELLATION_REASON_MAX_LENGTH}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Let us know why you are cancelling"
            rows={3}
            value={reason}
          />
          {validationError && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {validationError}
            </p>
          )}
        </div>

        {error && <ErrorMessage message={error} />}

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            disabled={isSubmitting}
            onClick={handleClose}
            variant="secondary"
          >
            Keep order
          </Button>
          <Button loading={isSubmitting} type="submit" variant="danger">
            Confirm cancellation
          </Button>
        </div>
      </form>
    </Modal>
  );
}
