import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { PaymentAttemptStatusBadge } from "../../components/checkout/PaymentStatus";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Pagination } from "../../components/common/Pagination";
import { Toast } from "../../components/common/Toast";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import {
  PAYMENT_ATTEMPT_STATUS_LABELS,
  PAYMENT_ATTEMPT_STATUS_VALUES,
  PAYMENT_CONSTANTS,
  PAYMENT_MESSAGES,
  PAYMENT_PROVIDER_METADATA,
  PAYMENT_PROVIDER_VALUES,
} from "../../constants/payment.constants";
import {
  useAdminPayments,
  useReconcilePayments,
} from "../../hooks/useAdminPayments";
import { useAuthStore } from "../../store/auth.store";
import type {
  PaymentAttemptStatus,
  PaymentProviderCode,
} from "../../types/payment";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";

export function PaymentManagementPage() {
  const user = useAuthStore((state) => state.user);
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );
  const canRefund = permissions.has(ADMIN_PERMISSIONS.PAYMENTS_REFUND);

  const [page, setPage] = useState<number>(PAYMENT_CONSTANTS.DEFAULT_PAGE);
  const [provider, setProvider] = useState<PaymentProviderCode | "">("");
  const [status, setStatus] = useState<PaymentAttemptStatus | "">("");
  const [orderId, setOrderId] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const paymentsQuery = useAdminPayments({
    page,
    limit: PAYMENT_CONSTANTS.DEFAULT_LIMIT,
    provider: provider || undefined,
    status: status || undefined,
    orderId: orderId.trim() || undefined,
    sortOrder: "desc",
  });
  const reconcile = useReconcilePayments();

  async function handleReconcile() {
    if (!canRefund || reconcile.isPending) return;
    setActionError(null);
    try {
      const response = await reconcile.mutateAsync();
      const s = response.data;
      setToastMessage(
        `${PAYMENT_MESSAGES.RECONCILE_SUCCESS} Checked ${s.checkedPayments} payment(s), updated ${s.updatedPayments}.`,
      );
    } catch (error) {
      setActionError(toApiError(error).message);
    }
  }

  return (
    <div className="space-y-6">
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            Payment Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect payment attempts across providers, manage refunds, and run
            reconciliation.
          </p>
        </div>

        {canRefund && (
          <Button
            loading={reconcile.isPending}
            onClick={() => void handleReconcile()}
            size="sm"
            variant="secondary"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            <span>Reconcile Pending</span>
          </Button>
        )}
      </div>

      {actionError && <ErrorMessage message={actionError} />}

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label
            className="mb-1 block text-xs font-semibold text-slate-600"
            htmlFor="admin-payment-provider"
          >
            Provider
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="admin-payment-provider"
            onChange={(event) => {
              setProvider(event.target.value as PaymentProviderCode | "");
              setPage(1);
            }}
            value={provider}
          >
            <option value="">All providers</option>
            {PAYMENT_PROVIDER_VALUES.map((code) => (
              <option key={code} value={code}>
                {PAYMENT_PROVIDER_METADATA[code].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="mb-1 block text-xs font-semibold text-slate-600"
            htmlFor="admin-payment-status"
          >
            Status
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="admin-payment-status"
            onChange={(event) => {
              setStatus(event.target.value as PaymentAttemptStatus | "");
              setPage(1);
            }}
            value={status}
          >
            <option value="">All statuses</option>
            {PAYMENT_ATTEMPT_STATUS_VALUES.map((value) => (
              <option key={value} value={value}>
                {PAYMENT_ATTEMPT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="mb-1 block text-xs font-semibold text-slate-600"
            htmlFor="admin-payment-order"
          >
            Order ID
          </label>
          <input
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="admin-payment-order"
            onChange={(event) => {
              setOrderId(event.target.value);
              setPage(1);
            }}
            placeholder="Filter by exact Order ID"
            type="text"
            value={orderId}
          />
        </div>
      </div>

      {paymentsQuery.isPending ? (
        <LoadingState label="Loading payments" />
      ) : paymentsQuery.isError ? (
        <ErrorMessage
          message={toApiError(paymentsQuery.error).message}
          onRetry={() => void paymentsQuery.refetch()}
        />
      ) : paymentsQuery.data.data.length === 0 ? (
        <EmptyState
          description="Try adjusting your provider, status, or order ID filters."
          title="No payments found"
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <th className="px-4 py-3">Payment ID</th>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Refunded</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentsQuery.data.data.map((payment) => (
                  <tr className="hover:bg-slate-50/70" key={payment.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {payment.id}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link
                        className="text-emerald-900 underline-offset-2 hover:underline"
                        to={`/dashboard/orders/${payment.orderId}`}
                      >
                        {payment.orderId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {PAYMENT_PROVIDER_METADATA[payment.provider].label}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-slate-900">
                      {formatPrice(payment.amount, payment.currency)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {Number(payment.refundedAmount) > 0
                        ? formatPrice(payment.refundedAmount, payment.currency)
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentAttemptStatusBadge status={payment.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(payment.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        className="inline-flex min-h-8 items-center rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                        to={`/dashboard/payments/${payment.id}`}
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            onPageChange={setPage}
            page={paymentsQuery.data.pagination.page}
            totalPages={paymentsQuery.data.pagination.totalPages}
          />
        </div>
      )}
    </div>
  );
}
