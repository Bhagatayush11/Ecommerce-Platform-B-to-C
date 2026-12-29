import { ArrowLeft, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  PaymentAttemptStatusBadge,
  RefundStatusBadge,
} from "../../components/checkout/PaymentStatus";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import {
  PAYMENT_CONSTANTS,
  PAYMENT_MESSAGES,
  PAYMENT_PROVIDER_METADATA,
} from "../../constants/payment.constants";
import {
  useAdminPaymentById,
  useInitiateRefund,
} from "../../hooks/useAdminPayments";
import { generateIdempotencyKey } from "../../hooks/useCheckout";
import { buildInitiateRefundSchema } from "../../schemas/payment.schema";
import { useAuthStore } from "../../store/auth.store";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";

export function PaymentDetailPage() {
  const { paymentId = "" } = useParams();
  const user = useAuthStore((state) => state.user);
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );
  const canRefundPermission = permissions.has(
    ADMIN_PERMISSIONS.PAYMENTS_REFUND,
  );

  const paymentQuery = useAdminPaymentById(paymentId);
  const initiateRefund = useInitiateRefund();

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundIdempotencyKey, setRefundIdempotencyKey] = useState(() =>
    generateIdempotencyKey("ref"),
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const payment = paymentQuery.data;
  const captured = Number(payment?.capturedAmount ?? 0);
  const refunded = Number(payment?.refundedAmount ?? 0);
  const reservedPending = (payment?.refunds ?? [])
    .filter((r) => r.status === "PENDING" || r.status === "PROCESSING")
    .reduce((sum, r) => sum + Number(r.amount), 0);
  const maxRefundable = Math.max(
    0,
    Number((captured - Math.max(refunded, refunded + reservedPending)).toFixed(2)),
  );
  const isRefundableStatus =
    payment?.status === "CAPTURED" ||
    payment?.status === "PARTIALLY_REFUNDED";
  const showRefundButton =
    canRefundPermission && isRefundableStatus && maxRefundable > 0;

  function openRefundModal() {
    setRefundAmount(maxRefundable.toFixed(2));
    setRefundReason("");
    setRefundError(null);
    setRefundIdempotencyKey(generateIdempotencyKey("ref"));
    setRefundOpen(true);
  }

  async function handleConfirmRefund(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payment || initiateRefund.isPending) return;
    setRefundError(null);

    const parsed = buildInitiateRefundSchema(maxRefundable).safeParse({
      amount: refundAmount.trim(),
      reason: refundReason.trim() || undefined,
    });

    if (!parsed.success) {
      setRefundError(
        parsed.error.issues[0]?.message ?? "Invalid refund details.",
      );
      return;
    }

    try {
      await initiateRefund.mutateAsync({
        paymentId: payment.id,
        payload: {
          amount: parsed.data.amount,
          ...(parsed.data.reason ? { reason: parsed.data.reason } : {}),
          idempotencyKey: refundIdempotencyKey,
        },
      });
      setRefundOpen(false);
      setToastMessage(PAYMENT_MESSAGES.REFUND_SUCCESS);
    } catch (error) {
      setRefundError(toApiError(error).message);
    }
  }

  return (
    <div className="space-y-6">
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />

      <Link
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-emerald-900"
        to="/dashboard/payments"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        <span>Back to Payments</span>
      </Link>

      {paymentQuery.isPending ? (
        <LoadingState label="Loading payment details" />
      ) : paymentQuery.isError ? (
        <ErrorMessage
          message={toApiError(paymentQuery.error).message}
          onRetry={() => void paymentQuery.refetch()}
        />
      ) : payment ? (
        <>
          <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold text-slate-950">
                  Payment Details
                </h1>
                <PaymentAttemptStatusBadge status={payment.status} />
              </div>
              <p className="mt-1 font-mono text-xs text-slate-500">
                {payment.id}
              </p>
            </div>

            {showRefundButton && (
              <Button onClick={openRefundModal} size="sm" variant="danger">
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>Issue Refund</span>
              </Button>
            )}
          </div>

          <dl className="grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 text-sm shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-slate-500">Order</dt>
              <dd className="mt-1 font-mono text-xs font-semibold">
                <Link
                  className="text-emerald-900 hover:underline"
                  to={`/dashboard/orders/${payment.orderId}`}
                >
                  {payment.orderId}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Provider</dt>
              <dd className="mt-1 font-semibold text-slate-950">
                {PAYMENT_PROVIDER_METADATA[payment.provider].label}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Amount</dt>
              <dd className="mt-1 text-base font-bold tabular-nums text-slate-950">
                {formatPrice(payment.amount, payment.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Captured / Refunded</dt>
              <dd className="mt-1 font-medium tabular-nums text-slate-900">
                {formatPrice(payment.capturedAmount, payment.currency)} /{" "}
                {formatPrice(payment.refundedAmount, payment.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Provider Payment ID</dt>
              <dd className="mt-1 break-all font-mono text-xs text-slate-700">
                {payment.providerPaymentId ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Provider Order ID</dt>
              <dd className="mt-1 break-all font-mono text-xs text-slate-700">
                {payment.providerOrderId ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Created At</dt>
              <dd className="mt-1 text-slate-700">
                {new Date(payment.createdAt).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Refundable Balance</dt>
              <dd className="mt-1 font-semibold tabular-nums text-emerald-900">
                {formatPrice(maxRefundable.toFixed(2), payment.currency)}
              </dd>
            </div>
          </dl>

          {payment.failureReason && (
            <ErrorMessage message={payment.failureReason} />
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-950">
                Refund History
              </h2>
              {payment.refunds.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No refunds have been issued for this payment.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-sm">
                  {payment.refunds.map((refund) => (
                    <li className="py-3" key={refund.id}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold tabular-nums text-slate-950">
                          {formatPrice(refund.amount, refund.currency)}
                        </span>
                        <RefundStatusBadge status={refund.status} />
                      </div>
                      {refund.reason && (
                        <p className="mt-1 text-xs text-slate-600">
                          {refund.reason}
                        </p>
                      )}
                      {refund.failureReason && (
                        <p className="mt-1 text-xs text-rose-700">
                          {refund.failureReason}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(refund.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-950">
                Status History
              </h2>
              {payment.statusHistory.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No status transitions recorded.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-sm">
                  {payment.statusHistory.map((entry) => (
                    <li className="py-3" key={entry.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <PaymentAttemptStatusBadge status={entry.newStatus} />
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {entry.actorLabel ??
                            (entry.actorType === "CUSTOMER"
                              ? "Customer"
                              : entry.actorType === "ADMIN"
                                ? "Admin"
                                : entry.actorType === "WEBHOOK"
                                  ? `${PAYMENT_PROVIDER_METADATA[payment.provider].label} Webhook`
                                  : PAYMENT_PROVIDER_METADATA[payment.provider]
                                      .label)}
                        </span>
                      </div>
                      {entry.reason && (
                        <p className="mt-1 text-xs text-slate-600">
                          {entry.reason}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">
              Transactions
            </h2>
            {payment.transactions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No provider transactions recorded yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                      <th className="pb-2 pr-4">Type</th>
                      <th className="pb-2 pr-4">Provider Ref</th>
                      <th className="pb-2 pr-4">Amount</th>
                      <th className="pb-2 pr-4">Status</th>
                      <th className="pb-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payment.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">
                          {tx.type}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                          {tx.providerTransactionId ?? "—"}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums text-slate-900">
                          {formatPrice(tx.amount, tx.currency)}
                        </td>
                        <td className="py-2.5 pr-4 text-xs font-medium text-slate-700">
                          {tx.status}
                        </td>
                        <td className="py-2.5 text-xs text-slate-500">
                          {new Date(tx.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <Modal
            onClose={() => setRefundOpen(false)}
            open={refundOpen}
            title="Confirm Refund"
          >
            <form
              className="space-y-4"
              onSubmit={(event) => void handleConfirmRefund(event)}
            >
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">
                    Eligible refundable amount
                  </span>
                  <span className="font-bold tabular-nums text-emerald-950">
                    {formatPrice(maxRefundable.toFixed(2), payment.currency)}
                  </span>
                </div>
              </div>

              <div>
                <label
                  className="block text-sm font-semibold text-slate-900"
                  htmlFor="refund-amount"
                >
                  Refund amount ({payment.currency})
                </label>
                <input
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  id="refund-amount"
                  inputMode="decimal"
                  onChange={(event) => setRefundAmount(event.target.value)}
                  required
                  type="text"
                  value={refundAmount}
                />
              </div>

              <div>
                <label
                  className="block text-sm font-semibold text-slate-900"
                  htmlFor="refund-reason"
                >
                  Reason{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  id="refund-reason"
                  maxLength={PAYMENT_CONSTANTS.REASON_MAX_LENGTH}
                  onChange={(event) => setRefundReason(event.target.value)}
                  placeholder="Describe why this refund is being issued"
                  rows={3}
                  value={refundReason}
                />
              </div>

              {refundError && <ErrorMessage message={refundError} />}

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <Button
                  disabled={initiateRefund.isPending}
                  onClick={() => setRefundOpen(false)}
                  variant="secondary"
                >
                  Cancel
                </Button>
                <Button
                  loading={initiateRefund.isPending}
                  type="submit"
                  variant="danger"
                >
                  Confirm Refund
                </Button>
              </div>
            </form>
          </Modal>
        </>
      ) : null}
    </div>
  );
}
