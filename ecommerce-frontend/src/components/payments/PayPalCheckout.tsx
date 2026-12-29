import { useEffect, useRef, useState } from "react";
import { PAYMENT_CONSTANTS } from "../../constants/payment.constants";
import type {
  PayPalCheckoutPayload,
  VerifyPaymentInput,
} from "../../types/payment";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";

interface PayPalButtonsInstance {
  render: (container: HTMLElement) => Promise<void>;
  close?: () => Promise<void>;
}

interface PayPalNamespace {
  Buttons?: (options: {
    style?: {
      layout?: "vertical" | "horizontal";
      color?: "gold" | "blue" | "silver" | "white" | "black";
      shape?: "rect" | "pill";
      label?: "paypal" | "pay";
    };
    createOrder: () => Promise<string>;
    onApprove: (data: { orderID: string }) => Promise<void>;
    onCancel: () => void;
    onError: (err: unknown) => void;
  }) => PayPalButtonsInstance;
}

declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

const loadedPayPalKeys = new Map<string, Promise<boolean>>();

function loadPayPalSdk(clientId: string, currency: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const cacheKey = `${clientId}:${currency.toUpperCase()}`;
  const existing = loadedPayPalKeys.get(cacheKey);
  if (existing) return existing;

  const params = new URLSearchParams({
    "client-id": clientId,
    currency: currency.toUpperCase(),
    intent: "capture",
  });
  const src = `${PAYMENT_CONSTANTS.PAYPAL_SDK_BASE_URL}?${params.toString()}`;

  const promise = new Promise<boolean>((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`,
    );
    if (existingScript) {
      existingScript.addEventListener("load", () =>
        resolve(Boolean(window.paypal?.Buttons)),
      );
      existingScript.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(Boolean(window.paypal?.Buttons));
    script.onerror = () => {
      loadedPayPalKeys.delete(cacheKey);
      resolve(false);
    };
    document.body.appendChild(script);
  });

  loadedPayPalKeys.set(cacheKey, promise);
  return promise;
}

interface PayPalCheckoutProps {
  checkout: PayPalCheckoutPayload;
  clientId?: string | null | undefined;
  onSuccess: (payload: VerifyPaymentInput) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

export function PayPalCheckout({
  checkout,
  clientId,
  onSuccess,
  onCancel,
  onError,
}: PayPalCheckoutProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handledRef = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sdkError, setSdkError] = useState<string | null>(null);

  const resolvedClientId =
    clientId || import.meta.env.VITE_PAYPAL_CLIENT_ID || "";

  useEffect(() => {
    let cancelled = false;
    let buttonsInstance: PayPalButtonsInstance | null = null;

    if (!resolvedClientId) {
      setIsLoading(false);
      setSdkError(
        "PayPal is not configured on this environment. Please choose another payment method.",
      );
      return;
    }

    setIsLoading(true);
    setSdkError(null);

    loadPayPalSdk(resolvedClientId, checkout.currency)
      .then((loaded) => {
        if (cancelled) return;
        setIsLoading(false);

        if (!loaded || !window.paypal?.Buttons || !containerRef.current) {
          const msg =
            "Unable to load PayPal Checkout. Check your connection and try again.";
          setSdkError(msg);
          onError(msg);
          return;
        }

        containerRef.current.innerHTML = "";
        buttonsInstance = window.paypal.Buttons({
          style: {
            layout: "vertical",
            shape: "pill",
            label: "pay",
          },
          createOrder: async () => checkout.orderId,
          onApprove: async (data) => {
            if (handledRef.current) return;
            handledRef.current = true;
            // Send provider order reference to backend for server-side capture & verification.
            onSuccess({
              providerOrderId: data.orderID || checkout.orderId,
              providerSessionId: data.orderID || checkout.orderId,
            });
          },
          onCancel: () => {
            if (handledRef.current) return;
            handledRef.current = true;
            onCancel();
          },
          onError: () => {
            if (handledRef.current) return;
            handledRef.current = true;
            onError("PayPal encountered an error. Please try again.");
          },
        });

        void buttonsInstance.render(containerRef.current);
      })
      .catch(() => {
        if (cancelled) return;
        setIsLoading(false);
        const msg = "Unable to initialize PayPal Checkout.";
        setSdkError(msg);
        onError(msg);
      });

    return () => {
      cancelled = true;
      if (buttonsInstance?.close) {
        void buttonsInstance.close();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout.currency, checkout.orderId, resolvedClientId]);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-600">
        Approve your payment using the PayPal button below. Final capture and
        verification happen securely on our server.
      </p>

      {isLoading && <LoadingState label="Loading PayPal Checkout" />}
      {sdkError && <ErrorMessage message={sdkError} />}

      <div ref={containerRef} />

      <div className="flex justify-end">
        <Button onClick={onCancel} size="sm" variant="secondary">
          Cancel
        </Button>
      </div>
    </div>
  );
}
