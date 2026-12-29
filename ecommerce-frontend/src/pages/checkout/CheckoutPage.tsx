import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckoutAddress } from "../../components/checkout/CheckoutAddress";
import { CheckoutSummary } from "../../components/checkout/CheckoutSummary";
import { PaymentMethodSelector } from "../../components/checkout/PaymentMethodSelector";
import { PaymentProcessing } from "../../components/checkout/PaymentProcessing";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { PayPalCheckout } from "../../components/payments/PayPalCheckout";
import { RazorpayCheckout } from "../../components/payments/RazorpayCheckout";
import { StripeCheckout } from "../../components/payments/StripeCheckout";
import { CART_CONSTANTS } from "../../constants/cart.constants";
import { PAYMENT_MESSAGES } from "../../constants/payment.constants";
import { useAddresses } from "../../hooks/useAddresses";
import { useCart, useCreateOrder } from "../../hooks/useCart";
import { generateIdempotencyKey, useCheckout } from "../../hooks/useCheckout";
import { useMyOrderById } from "../../hooks/useOrders";
import { useCreatePayment, useVerifyPayment } from "../../hooks/usePayment";
import { usePaymentMethods } from "../../hooks/usePaymentMethods";
import { useAuthStore } from "../../store/auth.store";
import type {
  PayPalCheckoutPayload,
  RazorpayCheckoutPayload,
  StripeCheckoutPayload,
  VerifyPaymentInput,
} from "../../types/payment";
import { toApiError } from "../../utils/api-error";

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const existingOrderId = searchParams.get("orderId") ?? "";
  const user = useAuthStore((state) => state.user);

  const cartQuery = useCart();
  const addressesQuery = useAddresses();
  const existingOrderQuery = useMyOrderById(existingOrderId);
  const createOrder = useCreateOrder();
  const createPayment = useCreatePayment();
  const verifyPayment = useVerifyPayment();

  const checkout = useCheckout(null);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [orderIdempotencyKey] = useState(() => generateIdempotencyKey("ord"));

  const activeOrder = checkout.order ?? existingOrderQuery.data ?? null;
  const activeCurrency = activeOrder?.currency;
  const paymentMethodsQuery = usePaymentMethods(activeCurrency);

  const addresses = addressesQuery.data ?? [];
  const effectiveAddressId =
    selectedAddressId && addresses.some((a) => a.id === selectedAddressId)
      ? selectedAddressId
      : (addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "");

  // Auto-select the first enabled provider when loaded if none selected.
  useEffect(() => {
    if (checkout.selectedProvider) return;
    const first = paymentMethodsQuery.enabledProviders[0];
    if (first) {
      checkout.setSelectedProvider(first.code);
    }
  }, [checkout, paymentMethodsQuery.enabledProviders]);

  const isBusy =
    createOrder.isPending ||
    createPayment.isPending ||
    verifyPayment.isPending ||
    checkout.uiState === "CREATING_PAYMENT" ||
    checkout.uiState === "PROCESSING";

  const hasUnpurchasableItems =
    !activeOrder &&
    (cartQuery.data?.items.some((item) => !item.isPurchasable) ?? false);

  async function handleStartPayment() {
    if (!checkout.lockSubmission()) return;
    setFormError(null);

    try {
      const provider = checkout.selectedProvider;
      if (!provider) {
        setFormError(PAYMENT_MESSAGES.SELECT_PROVIDER_REQUIRED);
        checkout.unlockSubmission();
        return;
      }

      const providerOption = paymentMethodsQuery.enabledProviders.find(
        (p) => p.code === provider,
      );
      if (!providerOption) {
        setFormError(PAYMENT_MESSAGES.NO_PROVIDERS_AVAILABLE);
        checkout.unlockSubmission();
        return;
      }

      let targetOrder = activeOrder;

      if (!targetOrder) {
        if (!effectiveAddressId) {
          setFormError("Please select a delivery address to continue.");
          checkout.unlockSubmission();
          return;
        }
        if (!cartQuery.data || cartQuery.data.items.length === 0) {
          setFormError("Your cart is empty.");
          checkout.unlockSubmission();
          return;
        }
        if (hasUnpurchasableItems) {
          setFormError(
            "Some items in your cart are unavailable. Please update your cart first.",
          );
          checkout.unlockSubmission();
          return;
        }

        checkout.markCreating();
        const createdOrderResponse = await createOrder.mutateAsync({
          shippingAddressId: effectiveAddressId,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          idempotencyKey: orderIdempotencyKey,
        });
        targetOrder = createdOrderResponse.data;
        checkout.setOrder(targetOrder);
      } else {
        checkout.markCreating();
      }

      const paymentResponse = await createPayment.mutateAsync({
        orderId: targetOrder.id,
        provider,
        idempotencyKey: generateIdempotencyKey("pay"),
      });

      checkout.markAwaitingAction(paymentResponse.data);
    } catch (error) {
      const normalized = toApiError(error);
      setFormError(normalized.message);
      checkout.markFailed(normalized.message);
      checkout.unlockSubmission();
    }
  }

  async function handleVerifyCallback(payload: VerifyPaymentInput) {
    const paymentId = checkout.paymentSession?.payment.id;
    const orderId = activeOrder?.id ?? checkout.paymentSession?.payment.orderId;
    if (!paymentId || !orderId) return;

    checkout.markProcessing();
    try {
      const response = await verifyPayment.mutateAsync({ paymentId, payload });
      const verified = response.data;
      checkout.markVerifiedResult(verified);

      if (verified.status === "CAPTURED") {
        navigate(
          `/payment/success?paymentId=${encodeURIComponent(verified.id)}&orderId=${encodeURIComponent(verified.orderId)}`,
          { replace: true },
        );
      } else if (
        verified.status === "PENDING" ||
        verified.status === "AUTHORIZED" ||
        verified.status === "CREATED"
      ) {
        navigate(
          `/payment/success?paymentId=${encodeURIComponent(verified.id)}&orderId=${encodeURIComponent(verified.orderId)}&pending=1`,
          { replace: true },
        );
      } else {
        navigate(
          `/payment/failure?paymentId=${encodeURIComponent(verified.id)}&orderId=${encodeURIComponent(verified.orderId)}`,
          { replace: true },
        );
      }
    } catch (error) {
      const msg = toApiError(error).message;
      checkout.markFailed(msg);
      navigate(
        `/payment/failure?paymentId=${encodeURIComponent(paymentId)}&orderId=${encodeURIComponent(orderId)}`,
        { replace: true, state: { message: msg } },
      );
    } finally {
      checkout.unlockSubmission();
    }
  }

  function handleSdkCancel() {
    checkout.unlockSubmission();
    checkout.markCancelled(PAYMENT_MESSAGES.PAYMENT_CANCELLED);
    setFormError(PAYMENT_MESSAGES.PAYMENT_CANCELLED);
  }

  function handleSdkError(message: string) {
    checkout.unlockSubmission();
    checkout.markFailed(message);
    setFormError(message);
  }

  // Loading states
  if (existingOrderId && existingOrderQuery.isPending) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Loading your order for payment" />
      </section>
    );
  }

  if (existingOrderId && existingOrderQuery.isError) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <ErrorMessage
          message={toApiError(existingOrderQuery.error).message}
          onRetry={() => void existingOrderQuery.refetch()}
        />
      </section>
    );
  }

  if (activeOrder && activeOrder.paymentStatus === "PAID") {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-12 text-center sm:px-6 lg:px-8">
        <EmptyState
          description={`Order #${activeOrder.orderNumber} has already been paid.`}
          title="Order already paid"
        />
        <Link
          className="inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white hover:bg-emerald-800"
          to={`/orders/${activeOrder.id}`}
        >
          View Order Details
        </Link>
      </section>
    );
  }

  if (!existingOrderId && !activeOrder && cartQuery.isPending) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Loading your checkout" />
      </section>
    );
  }

  if (!existingOrderId && !activeOrder && cartQuery.isError) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <ErrorMessage
          message={toApiError(cartQuery.error).message}
          onRetry={() => void cartQuery.refetch()}
        />
      </section>
    );
  }

  if (
    !activeOrder &&
    (!cartQuery.data || cartQuery.data.items.length === 0)
  ) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-12 text-center sm:px-6 lg:px-8">
        <EmptyState
          description="Add items to your cart before proceeding to checkout."
          title="Your cart is empty"
        />
        <Link
          className="inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white hover:bg-emerald-800"
          to="/products"
        >
          Browse Products
        </Link>
      </section>
    );
  }

  const activeSession = checkout.paymentSession;
  const paypalConfig = paymentMethodsQuery.providers.find(
    (p) => p.code === "PAYPAL",
  )?.publicConfig;

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="mb-6">
        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-emerald-900"
          to={activeOrder ? `/orders/${activeOrder.id}` : "/cart"}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>{activeOrder ? "Back to Order" : "Back to Cart"}</span>
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          {PAYMENT_MESSAGES.CHECKOUT_TITLE}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {PAYMENT_MESSAGES.CHECKOUT_SUBTITLE}
        </p>
      </div>

      {formError && (
        <div className="mb-6">
          <ErrorMessage message={formError} />
        </div>
      )}

      {hasUnpurchasableItems && (
        <div className="mb-6">
          <ErrorMessage message="Some items in your cart are unavailable or out of stock. Return to your cart to update quantities." />
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-6">
          {!activeOrder && (
            <CheckoutAddress
              addresses={addresses}
              disabled={isBusy || checkout.uiState === "AWAITING_ACTION"}
              error={
                addressesQuery.isError
                  ? toApiError(addressesQuery.error).message
                  : null
              }
              isLoading={addressesQuery.isPending}
              onRetry={() => void addressesQuery.refetch()}
              onSelectAddress={setSelectedAddressId}
              selectedAddressId={effectiveAddressId}
            />
          )}

          {!activeOrder && (
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <label
                className="block text-sm font-semibold text-slate-900"
                htmlFor="checkout-notes"
              >
                Delivery Notes{" "}
                <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <textarea
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-100"
                disabled={isBusy || checkout.uiState === "AWAITING_ACTION"}
                id="checkout-notes"
                maxLength={CART_CONSTANTS.ORDER_NOTES_MAX_LENGTH}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Any delivery instructions for the courier"
                rows={2}
                value={notes}
              />
            </section>
          )}

          {checkout.uiState === "PROCESSING" ||
          checkout.uiState === "CREATING_PAYMENT" ? (
            <PaymentProcessing />
          ) : checkout.uiState === "AWAITING_ACTION" && activeSession ? (
            <section className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-950">
                  Complete your payment
                </h2>
                <Button
                  onClick={() => checkout.resetForRetry()}
                  size="sm"
                  variant="ghost"
                >
                  Change method
                </Button>
              </div>

              {activeSession.payment.provider === "RAZORPAY" && (
                <RazorpayCheckout
                  checkout={activeSession.checkout as RazorpayCheckoutPayload}
                  customerEmail={user?.email}
                  customerName={
                    user
                      ? `${user.firstName} ${user.lastName ?? ""}`.trim()
                      : undefined
                  }
                  onCancel={handleSdkCancel}
                  onError={handleSdkError}
                  onSuccess={(payload) => void handleVerifyCallback(payload)}
                  orderNumber={activeOrder?.orderNumber}
                />
              )}

              {activeSession.payment.provider === "STRIPE" && (
                <StripeCheckout
                  checkout={activeSession.checkout as StripeCheckoutPayload}
                  onCancel={handleSdkCancel}
                  onError={handleSdkError}
                  onSuccess={(payload) => void handleVerifyCallback(payload)}
                  orderId={activeSession.payment.orderId}
                  paymentId={activeSession.payment.id}
                />
              )}

              {activeSession.payment.provider === "PAYPAL" && (
                <PayPalCheckout
                  checkout={activeSession.checkout as PayPalCheckoutPayload}
                  clientId={paypalConfig?.clientId}
                  onCancel={handleSdkCancel}
                  onError={handleSdkError}
                  onSuccess={(payload) => void handleVerifyCallback(payload)}
                />
              )}
            </section>
          ) : (
            <PaymentMethodSelector
              currency={activeCurrency}
              disabled={isBusy}
              error={
                paymentMethodsQuery.isError
                  ? toApiError(paymentMethodsQuery.error).message
                  : null
              }
              isLoading={paymentMethodsQuery.isPending}
              onRetry={() => void paymentMethodsQuery.refetch()}
              onSelectProvider={(code) => {
                setFormError(null);
                checkout.setSelectedProvider(code);
              }}
              providers={paymentMethodsQuery.providers}
              selectedProvider={checkout.selectedProvider}
            />
          )}
        </div>

        <CheckoutSummary
          cart={activeOrder ? undefined : cartQuery.data}
          ctaDisabled={
            isBusy ||
            hasUnpurchasableItems ||
            !checkout.selectedProvider ||
            (!activeOrder && !effectiveAddressId) ||
            paymentMethodsQuery.enabledProviders.length === 0
          }
          ctaLabel={
            activeOrder ? "Continue to Payment" : "Place Order & Pay"
          }
          ctaLoading={isBusy}
          helperNote={
            !activeOrder
              ? "Your order is created on the server before payment begins."
              : "You will complete payment securely with the selected provider."
          }
          onCtaClick={() => void handleStartPayment()}
          order={activeOrder}
          showCta={
            checkout.uiState !== "AWAITING_ACTION" &&
            checkout.uiState !== "PROCESSING" &&
            checkout.uiState !== "CREATING_PAYMENT"
          }
        />
      </div>
    </section>
  );
}
