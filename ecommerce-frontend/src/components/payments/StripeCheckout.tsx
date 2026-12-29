import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useMemo, useRef, useState } from "react";
import type {
  StripeCheckoutPayload,
  VerifyPaymentInput,
} from "../../types/payment";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";

const stripePromiseCache = new Map<string, Promise<Stripe | null>>();

function getStripePromise(publishableKey: string): Promise<Stripe | null> {
  const existing = stripePromiseCache.get(publishableKey);
  if (existing) return existing;
  const promise = loadStripe(publishableKey);
  stripePromiseCache.set(publishableKey, promise);
  return promise;
}

interface StripePaymentFormProps {
  paymentIntentId: string;
  returnUrl: string;
  onSuccess: (payload: VerifyPaymentInput) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

function StripePaymentForm({
  paymentIntentId,
  returnUrl,
  onSuccess,
  onCancel,
  onError,
}: StripePaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || submittedRef.current) return;

    setLocalError(null);
    setIsSubmitting(true);
    submittedRef.current = true;

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "if_required",
      });

      if (result.error) {
        const message =
          result.error.message ||
          "Stripe could not confirm your payment. Please try again.";
        setLocalError(message);
        submittedRef.current = false;
        setIsSubmitting(false);
        onError(message);
        return;
      }

      // Never treat client-side status as final proof; send reference to backend for verification.
      const resolvedId = result.paymentIntent?.id ?? paymentIntentId;
      onSuccess({ providerPaymentId: resolvedId });
    } catch {
      const message =
        "A network error occurred while confirming your payment. Please try again.";
      setLocalError(message);
      submittedRef.current = false;
      setIsSubmitting(false);
      onError(message);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <PaymentElement />
      </div>

      {localError && <ErrorMessage message={localError} />}

      <div className="flex flex-wrap gap-3">
        <Button
          disabled={!stripe || !elements}
          loading={isSubmitting}
          type="submit"
        >
          Confirm Payment
        </Button>
        <Button
          disabled={isSubmitting}
          onClick={onCancel}
          variant="secondary"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

interface StripeCheckoutProps {
  checkout: StripeCheckoutPayload;
  paymentId: string;
  orderId: string;
  onSuccess: (payload: VerifyPaymentInput) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

export function StripeCheckout({
  checkout,
  paymentId,
  orderId,
  onSuccess,
  onCancel,
  onError,
}: StripeCheckoutProps) {
  const publishableKey =
    checkout.publishableKey || import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";

  const stripePromise = useMemo(() => {
    if (!publishableKey) return null;
    return getStripePromise(publishableKey);
  }, [publishableKey]);

  if (!checkout.clientSecret || !stripePromise) {
    return (
      <ErrorMessage message="Stripe is not properly configured for this payment session. Please choose another payment method or try again later." />
    );
  }

  const returnUrl = `${window.location.origin}/payment/success?paymentId=${encodeURIComponent(
    paymentId,
  )}&orderId=${encodeURIComponent(orderId)}`;

  return (
    <Elements
      options={{
        clientSecret: checkout.clientSecret,
        appearance: { theme: "stripe" },
      }}
      stripe={stripePromise}
    >
      <StripePaymentForm
        onCancel={onCancel}
        onError={onError}
        onSuccess={onSuccess}
        paymentIntentId={checkout.paymentIntentId}
        returnUrl={returnUrl}
      />
    </Elements>
  );
}
