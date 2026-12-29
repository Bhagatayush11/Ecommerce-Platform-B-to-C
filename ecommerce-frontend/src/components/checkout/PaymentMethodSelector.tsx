import { Wallet } from "lucide-react";
import { PAYMENT_MESSAGES } from "../../constants/payment.constants";
import type {
  PaymentProviderCode,
  PaymentProviderOption,
} from "../../types/payment";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";
import { PaymentProviderCard } from "./PaymentProviderCard";

interface PaymentMethodSelectorProps {
  providers: PaymentProviderOption[];
  selectedProvider: PaymentProviderCode | null;
  onSelectProvider: (code: PaymentProviderCode) => void;
  currency?: string | undefined;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  disabled?: boolean;
}

export function PaymentMethodSelector({
  providers,
  selectedProvider,
  onSelectProvider,
  currency,
  isLoading,
  error,
  onRetry,
  disabled = false,
}: PaymentMethodSelectorProps) {
  const normalizedCurrency = currency?.trim().toUpperCase();
  const hasEnabledProvider = providers.some(
    (p) =>
      p.enabled &&
      (!normalizedCurrency ||
        p.supportedCurrencies.includes(normalizedCurrency)),
  );

  return (
    <section
      aria-labelledby="payment-method-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900">
          <Wallet aria-hidden="true" className="size-4" />
        </span>
        <div>
          <h2
            className="text-lg font-semibold text-slate-950"
            id="payment-method-heading"
          >
            Payment Method
          </h2>
          <p className="text-xs text-slate-500">
            Available payment options are loaded live from the server.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {isLoading ? (
          <LoadingState label="Loading available payment methods" />
        ) : error ? (
          <ErrorMessage message={error} onRetry={onRetry} />
        ) : providers.length === 0 || !hasEnabledProvider ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {PAYMENT_MESSAGES.NO_PROVIDERS_AVAILABLE}
          </div>
        ) : (
          providers.map((provider) => {
            const currencyUnsupported = Boolean(
              normalizedCurrency &&
                !provider.supportedCurrencies.includes(normalizedCurrency),
            );
            return (
              <PaymentProviderCard
                currencyUnsupported={currencyUnsupported}
                disabled={disabled}
                key={provider.code}
                onSelect={onSelectProvider}
                provider={provider}
                selected={selectedProvider === provider.code}
              />
            );
          })
        )}
      </div>
    </section>
  );
}
