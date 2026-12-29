import { useEffect, useRef, useState } from "react";
import { PAYMENT_CONSTANTS } from "../../constants/payment.constants";
import type {
  RazorpayCheckoutPayload,
  VerifyPaymentInput,
} from "../../types/payment";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (response: RazorpayFailureResponse) => void,
  ) => void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name?: string;
  description?: string;
  prefill?: {
    name?: string | undefined;
    email?: string | undefined;
  };
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
  handler: (response: RazorpayHandlerResponse) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PAYMENT_CONSTANTS.RAZORPAY_SCRIPT_URL}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = PAYMENT_CONSTANTS.RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

interface RazorpayCheckoutProps {
  checkout: RazorpayCheckoutPayload;
  orderNumber?: string | undefined;
  customerName?: string | undefined;
  customerEmail?: string | undefined;
  onSuccess: (payload: VerifyPaymentInput) => void;
  onCancel: () => void;
  onError: (message: string) => void;
  autoOpen?: boolean;
}

export function RazorpayCheckout({
  checkout,
  orderNumber,
  customerName,
  customerEmail,
  onSuccess,
  onCancel,
  onError,
  autoOpen = true,
}: RazorpayCheckoutProps) {
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [isLoadingSdk, setIsLoadingSdk] = useState(false);
  const handledRef = useRef(false);
  const openedRef = useRef(false);

  async function openCheckout() {
    if (handledRef.current) return;
    setSdkError(null);
    setIsLoadingSdk(true);

    const loaded = await loadRazorpayScript();
    setIsLoadingSdk(false);

    if (!loaded || !window.Razorpay) {
      const msg =
        "Unable to load Razorpay Checkout. Check your connection and try again.";
      setSdkError(msg);
      onError(msg);
      return;
    }

    try {
      const instance = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        order_id: checkout.orderId,
        description: orderNumber ? `Order ${orderNumber}` : "Order payment",
        prefill: {
          name: customerName,
          email: customerEmail,
        },
        theme: { color: "#064e3b" },
        modal: {
          ondismiss: () => {
            if (handledRef.current) return;
            handledRef.current = true;
            onCancel();
          },
        },
        handler: (response) => {
          if (handledRef.current) return;
          handledRef.current = true;
          onSuccess({
            providerOrderId: response.razorpay_order_id,
            providerPaymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
        },
      });

      instance.on("payment.failed", (response) => {
        if (handledRef.current) return;
        handledRef.current = true;
        onError(
          response.error?.description ||
            "Payment failed in Razorpay. Please try again.",
        );
      });

      instance.open();
    } catch {
      const msg = "Could not open Razorpay Checkout. Please try again.";
      setSdkError(msg);
      onError(msg);
    }
  }

  useEffect(() => {
    if (!autoOpen || openedRef.current) return;
    openedRef.current = true;
    void openCheckout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <p className="text-sm text-slate-700">
        Complete your payment in the secure Razorpay window. Do not close this
        tab while we verify your payment.
      </p>
      {sdkError && <ErrorMessage message={sdkError} />}
      <div className="flex flex-wrap gap-3">
        <Button
          loading={isLoadingSdk}
          onClick={() => {
            handledRef.current = false;
            void openCheckout();
          }}
        >
          Open Razorpay Checkout
        </Button>
        <Button onClick={onCancel} variant="secondary">
          Cancel
        </Button>
      </div>
    </div>
  );
}
